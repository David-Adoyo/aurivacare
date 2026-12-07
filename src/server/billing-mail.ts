import "server-only";
import { after } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { getDb, schema } from "./db";
import { audit, type Actor } from "./audit";
import { getBusiness } from "./business";
import { notify } from "./notify";
import { companyLines } from "@/components/docs/DocShell";
import { siteUrl } from "@/components/site/blocks";
import { formatDate, formatKES } from "@/lib/format";
import { invoiceTitle, shownLineCents, shownUnitCents, taxSummary } from "@/lib/invoice-view";
import QRCode from "qrcode";

/**
 * Automatic billing email (no staff step):
 *  - an invoice goes out the moment one is issued (customer accepts a price,
 *    accepts a quotation, or a contract month is billed);
 *  - a receipt goes out the moment an M-Pesa payment is confirmed.
 * Each email carries the branded document as a PDF plus a link to the live
 * document in the customer's account. Sending runs after the response, so a
 * slow or failed email never blocks the customer.
 */

type Payment = typeof schema.payments.$inferSelect;

/** Base URL for links inside emails (APP_URL wins, so links work before the custom domain is live). */
export const appUrl = () => (process.env.APP_URL ?? process.env.PUBLIC_BASE_URL ?? siteUrl()).replace(/\/$/, "");

/** Run after the response when inside a request, otherwise straight away. */
export function inBackground(label: string, fn: () => Promise<unknown>) {
  const run = () => fn().catch((e) => console.error(`[billing-mail] ${label}:`, e));
  try {
    after(run);
  } catch {
    void run();
  }
}

async function bundle(invoiceId: string) {
  const db = await getDb();
  const [inv] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, invoiceId));
  if (!inv) return null;
  const [lines, payments, [booking], [customer], [qr], b] = await Promise.all([
    db.select().from(schema.invoiceLines).where(eq(schema.invoiceLines.invoiceId, inv.id)),
    db.select().from(schema.payments).where(and(eq(schema.payments.invoiceId, inv.id), eq(schema.payments.status, "paid"))).orderBy(asc(schema.payments.createdAt)),
    inv.bookingId ? db.select().from(schema.bookings).where(eq(schema.bookings.id, inv.bookingId)) : Promise.resolve([]),
    db.select().from(schema.users).where(eq(schema.users.id, inv.customerId)),
    inv.quoteRequestId ? db.select().from(schema.quoteRequests).where(eq(schema.quoteRequests.id, inv.quoteRequestId)) : Promise.resolve([]),
    getBusiness(),
  ]);
  let contract: typeof schema.cleaningContracts.$inferSelect | undefined;
  if (inv.contractId) [contract] = await db.select().from(schema.cleaningContracts).where(eq(schema.cleaningContracts.id, inv.contractId));
  const email = customer?.email ?? booking?.contactEmail ?? qr?.contactEmail ?? contract?.contactEmail ?? null;
  const name = booking?.contactName ?? qr?.contactName ?? contract?.contactName ?? customer?.name ?? inv.buyerName;
  const verifyUrl = await (await import("./services/etims")).invoiceVerifyUrl(inv);
  return { inv, lines, payments, booking, customer, email, firstName: name.trim().split(/\s+/)[0], b, verifyUrl };
}
type Bundle = NonNullable<Awaited<ReturnType<typeof bundle>>>;

/* ───────────── PDF ───────────── */

const NAVY = rgb(16 / 255, 28 / 255, 44 / 255);
const LIME = rgb(195 / 255, 209 / 255, 46 / 255);
const INK = rgb(0.13, 0.15, 0.18);
const SOFT = rgb(0.4, 0.43, 0.48);
const MIST = rgb(0.955, 0.962, 0.97);
const LINE = rgb(0.87, 0.89, 0.91);
const MARK_A = "M3 97 39.6 10.4C42 4.6 45.6 2 50 2s8 2.6 10.4 8.4L97 97H72.5L55.6 54.5Q50 38 44.4 54.5L27.5 97Z";
const MARK_S = "M35 70Q50 83 65 70Q50 95 35 70Z";

/** The standard PDF fonts only cover Windows-1252: drop anything else. */
const safe = (s: string) => s.replace(/[^\x20-\x7E\xA0-\xFF–—‘’“”•…€]/g, "").trim();

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const out: string[] = [];
  let line = "";
  for (const w of safe(text).split(/\s+/)) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) > width && line) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out.length ? out : [""];
}

type Kind = { mode: "invoice" } | { mode: "receipt"; payment: Payment };

export async function billingPdf(x: Bundle, kind: Kind): Promise<Uint8Array> {
  const { inv, lines, booking, b } = x;
  const c = companyLines(b);
  const pdf = await PDFDocument.create();
  const receipt = kind.mode === "receipt" ? kind.payment : null;
  const title = invoiceTitle(inv);
  const credit = inv.kind === "credit_note";
  pdf.setTitle(receipt ? `Receipt ${receipt.receiptNumber ?? ""}` : `${title} ${inv.number}`);
  pdf.setAuthor(c.name);
  pdf.setCreator("AUVIRA");
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 46;
  let page: PDFPage = pdf.addPage([W, H]);
  const text = (s: string, x0: number, y0: number, o: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; align?: "left" | "right" } = {}) => {
    const size = o.size ?? 9.5, font = o.font ?? reg, str = safe(s);
    const w = font.widthOfTextAtSize(str, size);
    page.drawText(str, { x: o.align === "right" ? x0 - w : x0, y: y0, size, font, color: o.color ?? INK });
  };
  const mark = (x0: number, y0: number, size: number, a = NAVY) => {
    const scale = size / 100;
    page.drawSvgPath(MARK_A, { x: x0, y: y0, scale, color: a });
    page.drawSvgPath(MARK_S, { x: x0, y: y0, scale, color: LIME });
  };
  const footer = () => {
    page.drawRectangle({ x: 0, y: 0, width: W, height: 30, color: NAVY });
    text(`${c.tradingLine ?? c.name}${c.kraPin ? `  •  KRA PIN ${c.kraPin}` : ""}${c.website ? `  •  ${c.website}` : ""}`, M, 11, { size: 7.5, color: rgb(1, 1, 1) });
    text("Nairobi, Kenya", W - M, 11, { size: 7.5, color: LIME, align: "right" });
  };

  // Letterhead
  page.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: NAVY });
  page.drawRectangle({ x: 0, y: H - 6, width: W * 0.34, height: 6, color: LIME });
  mark(M, H - 30, 26);
  text("A U V I R A", M + 34, H - 50, { size: 15, font: bold });
  text("Professional cleaning. Trusted people. Better spaces.", M, H - 72, { size: 8, color: SOFT });
  let ry = H - 38;
  text(c.name, W - M, ry, { size: 9.5, font: bold, align: "right" });
  if (c.tradingLine) text(c.tradingLine, W - M, (ry -= 11), { size: 7, color: SOFT, align: "right" });
  for (const l of [...c.lines, ...(c.kraPin ? [`KRA PIN ${c.kraPin}`] : [])]) text(l, W - M, (ry -= 12), { size: 8, color: SOFT, align: "right" });

  // Title
  let y = Math.min(H - 110, ry - 22);
  text(receipt ? "Receipt" : title, M, y, { size: 22, font: bold });
  text(receipt ? (receipt.receiptNumber ?? "") : inv.number, W - M, y + 2, { size: 9.5, font: bold, color: SOFT, align: "right" });
  page.drawRectangle({ x: M, y: y - 9, width: W - 2 * M, height: 1.6, color: NAVY });
  y -= 36;

  // Billed to + meta
  text(receipt ? "RECEIVED FROM" : "BILLED TO", M, y, { size: 7.5, font: bold, color: SOFT });
  text(inv.buyerName, M, y - 15, { size: 11, font: bold });
  let by = y - 15;
  if (inv.buyerKraPin) text(`KRA PIN ${inv.buyerKraPin}`, M, (by -= 13), { color: SOFT });
  if (booking) text(`${booking.area}, Nairobi`, M, (by -= 13), { color: SOFT });
  if (booking?.date) text(`Service date: ${formatDate(booking.date)}${booking.timeWindow ? `, ${booking.timeWindow}` : ""}`, M, (by -= 13), { color: SOFT });

  const meta: [string, string][] = receipt
    ? [
        ["Receipt no.", receipt.receiptNumber ?? "—"],
        ["Date paid", formatDate(receipt.confirmedAt ?? receipt.createdAt, true)],
        ["Method", "M-Pesa"],
        ["M-Pesa code", receipt.receipt ?? "—"],
        ["For invoice", inv.number],
      ]
    : [
        [credit ? "Credit note no." : "Invoice no.", inv.number],
        ["Date issued", formatDate(inv.issuedAt)],
        ...(booking ? ([["Booking", booking.ref]] as [string, string][]) : []),
        ["Seller PIN", c.kraPin ?? "—"],
        ["CU invoice no.", inv.etimsRcptNo ? `${inv.etimsSdcId ?? ""}/${inv.etimsRcptNo}` : "Pending"],
      ];
  const bx = W / 2 + 20, bw = W - M - bx, bh = meta.length * 14 + 16;
  page.drawRectangle({ x: bx, y: y + 10 - bh, width: bw, height: bh, color: MIST });
  meta.forEach(([k, v], i) => {
    text(k, bx + 10, y - 4 - i * 14, { size: 8.5, color: SOFT });
    text(v, bx + bw - 10, y - 4 - i * 14, { size: 8.5, font: bold, align: "right" });
  });
  y = Math.min(by, y + 10 - bh) - 26;

  if (receipt) {
    // Amount received panel
    page.drawRectangle({ x: M, y: y - 58, width: W - 2 * M, height: 66, color: NAVY });
    text("AMOUNT RECEIVED", M + 16, y - 14, { size: 8, font: bold, color: LIME });
    text(formatKES(receipt.amountCents), M + 16, y - 44, { size: 26, font: bold, color: rgb(1, 1, 1) });
    const bal = Math.max(inv.totalCents - inv.paidCents, 0);
    text(bal > 0 ? "Balance still due" : "Invoice fully paid", W - M - 16, y - 18, { size: 8.5, color: rgb(1, 1, 1), align: "right" });
    text(formatKES(bal), W - M - 16, y - 40, { size: 15, font: bold, color: LIME, align: "right" });
    y -= 84;
  }

  // Lines
  const cols = { n: M + 6, d: M + 26, q: W - M - 200, u: W - M - 118, t: W - M - 100, a: W - M - 6 };
  page.drawRectangle({ x: M, y: y - 6, width: W - 2 * M, height: 20, color: NAVY });
  const white = rgb(1, 1, 1);
  text("#", cols.n, y, { size: 7.5, font: bold, color: white });
  text("DESCRIPTION", cols.d, y, { size: 7.5, font: bold, color: white });
  text("QTY", cols.q, y, { size: 7.5, font: bold, color: white, align: "right" });
  text("UNIT PRICE", cols.u, y, { size: 7.5, font: bold, color: white, align: "right" });
  text("TAX", cols.t, y, { size: 7.5, font: bold, color: white });
  text("AMOUNT", cols.a, y, { size: 7.5, font: bold, color: white, align: "right" });
  y -= 22;
  lines.forEach((l, i) => {
    const wrapped = wrap(l.description, reg, 9, cols.q - cols.d - 40);
    if (y - wrapped.length * 12 < 160) {
      footer();
      page = pdf.addPage([W, H]);
      y = H - 60;
    }
    text(String(i + 1), cols.n, y, { color: SOFT });
    wrapped.forEach((w, k) => text(w, cols.d, y - k * 12, { size: 9 }));
    text(String(l.quantity), cols.q, y, { align: "right" });
    text(formatKES(shownUnitCents(inv, l)), cols.u, y, { align: "right" });
    text(l.taxType, cols.t + 4, y);
    text(formatKES(shownLineCents(inv, l)), cols.a, y, { font: bold, align: "right" });
    y -= wrapped.length * 12 + 6;
    page.drawRectangle({ x: M, y: y + 2, width: W - 2 * M, height: 0.7, color: LINE });
    y -= 10;
  });

  // Totals
  const tx = W - M - 220;
  const rows: [string, string][] = [
    ["Net amount", formatKES(inv.subtotalCents)],
    ["VAT", inv.vatCents ? formatKES(inv.vatCents) : "Not charged"],
    ["Total", formatKES(inv.totalCents)],
    ...(credit ? [] : ([["Paid", formatKES(inv.paidCents)]] as [string, string][])),
  ];
  // Tax summary by KRA band, beside the totals.
  const ty0 = y;
  text("TAX SUMMARY", M, ty0, { size: 7.5, font: bold, color: SOFT });
  text("TAXABLE", M + 150, ty0, { size: 7.5, font: bold, color: SOFT, align: "right" });
  text("VAT", M + 215, ty0, { size: 7.5, font: bold, color: SOFT, align: "right" });
  taxSummary(lines).forEach((r, i) => {
    text(`${r.type}  ${r.label}`, M, ty0 - 14 - i * 13, { size: 8.5 });
    text(formatKES(r.taxable), M + 150, ty0 - 14 - i * 13, { size: 8.5, align: "right" });
    text(formatKES(r.tax), M + 215, ty0 - 14 - i * 13, { size: 8.5, align: "right" });
  });
  text(inv.vatRegistered ? (inv.taxInclusive ? "Prices include VAT." : "VAT is added to the prices shown.") : "Not VAT-registered: no VAT charged (type D).", M, ty0 - 14 - taxSummary(lines).length * 13 - 4, { size: 7, color: SOFT });
  rows.forEach(([k, v], i) => {
    text(k, tx, y - i * 15, { font: k === "Total" ? bold : reg, color: k === "Total" ? INK : SOFT });
    text(v, W - M, y - i * 15, { font: k === "Total" ? bold : reg, align: "right" });
  });
  y -= rows.length * 15 + 8;
  const balance = credit ? 0 : Math.max(inv.totalCents - inv.paidCents, 0);
  if (!credit) {
    page.drawRectangle({ x: tx - 8, y: y - 10, width: W - M - tx + 8, height: 28, color: NAVY });
    text("Balance due", tx, y, { font: bold, color: white });
    text(formatKES(balance), W - M - 8, y - 1, { size: 13, font: bold, color: LIME, align: "right" });
  }
  y -= 46;

  // KRA eTIMS control unit block, with the verification QR code once signed.
  if (y < 190) {
    footer();
    page = pdf.addPage([W, H]);
    y = H - 60;
  }
  const bh2 = 92;
  page.drawRectangle({ x: M, y: y - bh2 + 12, width: W - 2 * M, height: bh2, borderColor: LINE, borderWidth: 1 });
  const verify = x.verifyUrl;
  if (verify) {
    const png = await pdf.embedPng(await QRCode.toBuffer(verify, { margin: 0, width: 240, errorCorrectionLevel: "M" }));
    page.drawImage(png, { x: M + 10, y: y - bh2 + 22, width: 72, height: 72 });
  } else {
    page.drawRectangle({ x: M + 10, y: y - bh2 + 22, width: 72, height: 72, color: MIST });
    text("QR once signed", M + 16, y - bh2 / 2 + 12, { size: 6.5, color: SOFT });
  }
  const ex = M + 96;
  text("KRA eTIMS control unit information", ex, y, { size: 8.5, font: bold });
  const kv: [string, string][] = [
    ["CU serial no.", inv.etimsSdcId ?? "Pending"],
    ["CU invoice no.", inv.etimsRcptNo ? `${inv.etimsSdcId ?? ""}/${inv.etimsRcptNo}` : "Pending"],
    ["Internal data", inv.etimsInternalData ?? "-"],
    ["Receipt signature", inv.etimsSignature ?? "-"],
    ["Date and time", inv.etimsSignedAt ? formatDate(inv.etimsSignedAt, true) : "-"],
  ];
  kv.forEach(([k, v], i) => {
    text(k, ex, y - 14 - i * 11.5, { size: 7.5, color: SOFT });
    text(v.length > 60 ? `${v.slice(0, 60)}…` : v, ex + 90, y - 14 - i * 11.5, { size: 7.5 });
  });
  y -= bh2 + 12;

  // Payments received
  if (x.payments.length) {
    text("PAYMENTS RECEIVED", M, y, { size: 7.5, font: bold, color: SOFT });
    y -= 16;
    for (const p of x.payments) {
      text(formatDate(p.confirmedAt ?? p.createdAt, true), M, y);
      text(`M-Pesa${p.receipt ? `  •  ${p.receipt}` : ""}${p.receiptNumber ? `  •  ${p.receiptNumber}` : ""}`, M + 130, y);
      text(formatKES(p.amountCents), W - M, y, { font: bold, align: "right" });
      y -= 15;
    }
    y -= 10;
  }

  // How to pay
  if (!credit && balance > 0 && inv.status !== "void") {
    const till = b.str("PAYBILL_OR_TILL");
    const how = wrap(`Pay by M-Pesa from your AUVIRA account: open this invoice at ${appUrl()}/account/invoices/${inv.id} and approve the prompt on your phone.${till ? ` Or pay to ${till}, using ${inv.number} as the account number.` : ""}`, reg, 9, W - 2 * M - 28);
    const hh = how.length * 12 + 30;
    page.drawRectangle({ x: M, y: y - hh + 12, width: W - 2 * M, height: hh, borderColor: LIME, borderWidth: 1.6 });
    text("How to pay", M + 14, y - 4, { font: bold });
    how.forEach((l, i) => text(l, M + 14, y - 18 - i * 12, { size: 9 }));
    y -= hh + 8;
  }
  text(receipt ? "Thank you for your payment." : "Thank you for choosing AUVIRA.", M, Math.max(y, 50), { color: SOFT });
  footer();
  return pdf.save();
}

/* ───────────── Email ───────────── */

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

function emailHtml(x: Bundle, o: { heading: string; intro: string; highlight: [string, string]; facts: [string, string][]; button: [string, string]; showLines: boolean }) {
  const c = companyLines(x.b);
  const support = x.b.str("SUPPORT_EMAIL");
  const phone = x.b.str("PHONE");
  const rows = o.showLines
    ? x.lines
        .map((l) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e3e6ea;font-size:14px;color:#22262e">${esc(l.description)}${l.quantity > 1 ? ` &times; ${l.quantity}` : ""}</td><td align="right" style="padding:10px 0;border-bottom:1px solid #e3e6ea;font-size:14px;font-weight:700;color:#22262e;white-space:nowrap">${esc(formatKES(shownLineCents(x.inv, l)))}</td></tr>`)
        .join("")
    : "";
  const facts = o.facts.map(([k, v]) => `<tr><td style="padding:4px 0;font-size:13px;color:#667080">${esc(k)}</td><td align="right" style="padding:4px 0;font-size:13px;font-weight:600;color:#22262e">${esc(v)}</td></tr>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#f3f5f7;font-family:Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f7;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#101C2C;padding:22px 28px"><img src="${appUrl()}/icon-512.png" width="34" height="34" alt="" style="vertical-align:middle;border-radius:8px"> <span style="vertical-align:middle;color:#ffffff;font-size:20px;font-weight:800;letter-spacing:4px;margin-left:8px">AUVIRA</span></td></tr>
<tr><td style="height:5px;background:#C3D12E;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:30px 28px 8px">
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;color:#101C2C">${esc(o.heading)}</h1>
<p style="margin:0 0 22px;font-size:15px;line-height:1.55;color:#3a404a">${esc(o.intro)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#101C2C;border-radius:12px"><tr><td style="padding:18px 20px"><div style="font-size:11px;letter-spacing:2px;font-weight:700;color:#C3D12E;text-transform:uppercase">${esc(o.highlight[0])}</div><div style="font-size:30px;font-weight:800;color:#ffffff;margin-top:4px">${esc(o.highlight[1])}</div></td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px">${facts}</table>
${rows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px">${rows}</table>` : ""}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 8px"><tr><td style="background:#C3D12E;border-radius:999px"><a href="${o.button[1]}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:800;color:#101C2C;text-decoration:none">${esc(o.button[0])}</a></td></tr></table>
<p style="margin:14px 0 0;font-size:13px;line-height:1.55;color:#667080">The ${esc(o.heading.toLowerCase().includes("receipt") ? "receipt" : "invoice")} is attached as a PDF. Questions? Reply to this email${support ? ` or write to ${esc(support)}` : ""}${phone ? `, or call or WhatsApp ${esc(phone)}` : ""}.</p>
</td></tr>
<tr><td style="padding:22px 28px;background:#101C2C;color:#c9ced6;font-size:12px;line-height:1.6">${esc(c.tradingLine ?? c.name)}${c.kraPin ? ` &middot; KRA PIN ${esc(c.kraPin)}` : ""}<br>Professional cleaning. Trusted people. <span style="color:#C3D12E">Better spaces.</span></td></tr>
</table></td></tr></table></body></html>`;
}

async function deliver(x: Bundle, template: string, subject: string, text: string, html: string, file: { filename: string; content: Uint8Array }) {
  if (!x.email) return { status: "no_email" as const };
  const r = await notify({ userId: x.inv.customerId, to: x.email, channel: "email", template, subject, body: text, html, attachments: [file], replyTo: x.b.str("SUPPORT_EMAIL") });
  return { status: r.status, error: r.error };
}

/** Email the invoice (PDF attached). Safe to call more than once. */
export async function sendInvoiceEmail(invoiceId: string, actor: Actor | null = null) {
  const x = await bundle(invoiceId);
  if (!x) return { status: "not_found" };
  const { inv, booking } = x;
  const due = Math.max(inv.totalCents - inv.paidCents, 0);
  const link = `${appUrl()}/account/invoices/${inv.id}`;
  const what = booking ? `your booking ${booking.ref}` : inv.billingMonth ? "this month's visits" : "your job";
  const subject = due > 0 ? `Invoice ${inv.number} from AUVIRA: ${formatKES(due)}` : `Invoice ${inv.number} from AUVIRA (paid in full)`;
  const facts: [string, string][] = [
    ["Invoice no.", inv.number],
    ["Date issued", formatDate(inv.issuedAt)],
    ...(booking ? ([["Booking", booking.ref]] as [string, string][]) : []),
    ...(booking?.date ? ([["Service date", `${formatDate(booking.date)}${booking.timeWindow ? `, ${booking.timeWindow}` : ""}`]] as [string, string][]) : []),
  ];
  const till = x.b.str("PAYBILL_OR_TILL");
  const intro = `Hi ${x.firstName}, thank you for confirming ${what}. Here is your invoice. Pay by M-Pesa from your AUVIRA account${till ? ` or to ${till} using ${inv.number} as the account number` : ""}.`;
  const html = emailHtml(x, { heading: "Your invoice is ready", intro, highlight: [due > 0 ? "Amount due" : "Paid in full", formatKES(due > 0 ? due : inv.totalCents)], facts, button: [due > 0 ? "View and pay invoice" : "View invoice", link], showLines: true });
  const text = `${intro}\n\nInvoice ${inv.number}\nAmount due: ${formatKES(due)}\n\nView and pay: ${link}\n\nThe invoice is attached as a PDF.`;
  const pdf = await billingPdf(x, { mode: "invoice" });
  const r = await deliver(x, "invoice_email", subject, text, html, { filename: `${inv.number}.pdf`, content: pdf });
  if (r.status === "sent") await (await getDb()).update(schema.invoices).set({ emailedAt: new Date(), emailedTo: x.email }).where(eq(schema.invoices.id, inv.id));
  await audit(actor, "email_invoice", "invoice", inv.id, { to: x.email, status: r.status, error: r.error });
  return r;
}

/** Email the receipt for one confirmed payment (PDF attached). */
export async function sendReceiptEmail(paymentId: string, actor: Actor | null = null) {
  const db = await getDb();
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
  if (!p || p.status !== "paid") return { status: "not_paid" };
  const x = await bundle(p.invoiceId);
  if (!x) return { status: "not_found" };
  const { inv } = x;
  const bal = Math.max(inv.totalCents - inv.paidCents, 0);
  const link = `${appUrl()}/documents/receipt/${p.id}`;
  const subject = `Receipt ${p.receiptNumber ?? ""}: ${formatKES(p.amountCents)} received`.replace("  ", " ");
  const intro = `Hi ${x.firstName}, we have received your payment. Thank you! ${bal > 0 ? `A balance of ${formatKES(bal)} remains on invoice ${inv.number}.` : `Invoice ${inv.number} is now fully paid.`}`;
  const facts: [string, string][] = [
    ["Receipt no.", p.receiptNumber ?? "—"],
    ["Date paid", formatDate(p.confirmedAt ?? p.createdAt, true)],
    ["Method", "M-Pesa"],
    ["M-Pesa code", p.receipt ?? "—"],
    ["For invoice", inv.number],
    ["Balance remaining", formatKES(bal)],
  ];
  const html = emailHtml(x, { heading: "Payment received: your receipt", intro, highlight: ["Amount received", formatKES(p.amountCents)], facts, button: ["View receipt", link], showLines: false });
  const text = `${intro}\n\nReceipt ${p.receiptNumber}\nAmount: ${formatKES(p.amountCents)}\nM-Pesa code: ${p.receipt ?? "-"}\n\nView receipt: ${link}\n\nThe receipt is attached as a PDF.`;
  const pdf = await billingPdf(x, { mode: "receipt", payment: p });
  const r = await deliver(x, "receipt_email", subject, text, html, { filename: `${p.receiptNumber ?? `receipt-${inv.number}`}.pdf`, content: pdf });
  if (r.status === "sent") await db.update(schema.payments).set({ receiptEmailedAt: new Date() }).where(eq(schema.payments.id, p.id));
  await audit(actor, "email_receipt", "payment", p.id, { to: x.email, status: r.status, error: r.error });
  return r;
}

/** For the document pages: the same PDF the email carries. */
export async function invoicePdfFor(invoiceId: string) {
  const x = await bundle(invoiceId);
  return x ? { pdf: await billingPdf(x, { mode: "invoice" }), x } : null;
}
export async function receiptPdfFor(paymentId: string) {
  const db = await getDb();
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
  if (!p || p.status !== "paid") return null;
  const x = await bundle(p.invoiceId);
  return x ? { pdf: await billingPdf(x, { mode: "receipt", payment: p }), x, p } : null;
}
