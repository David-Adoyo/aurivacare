import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { getBusiness } from "@/server/business";
import { documentViewer, logDocument, staffCan } from "@/server/documents";
import { DocPage, DocSheet } from "@/components/docs/DocShell";
import { formatDate, formatKES } from "@/lib/format";
import { invoiceTitle, shownLineCents, shownUnitCents, taxSummary } from "@/lib/invoice-view";
import { invoiceVerifyUrl } from "@/server/services/etims";
import { QrCode } from "@/components/docs/QrCode";

export const metadata: Metadata = { title: "Invoice", robots: { index: false } };

export default async function InvoiceDocument({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await documentViewer(`/documents/invoice/${id}`);
  const db = await getDb();
  const [inv] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, id));
  if (!inv) notFound();
  const staff = staffCan(u, "invoices");
  if (!staff && inv.customerId !== u.id) notFound();
  await logDocument(u, "invoice", inv.id);
  const [lines, payments, [booking], b] = await Promise.all([
    db.select().from(schema.invoiceLines).where(eq(schema.invoiceLines.invoiceId, inv.id)),
    db.select().from(schema.payments).where(eq(schema.payments.invoiceId, inv.id)).orderBy(desc(schema.payments.createdAt)),
    inv.bookingId ? db.select().from(schema.bookings).where(eq(schema.bookings.id, inv.bookingId)) : Promise.resolve([]),
    getBusiness(),
  ]);
  const paid = payments.filter((p) => p.status === "paid");
  const credit = inv.kind === "credit_note";
  const balance = credit ? 0 : inv.totalCents - inv.paidCents;
  const settled = !credit && balance <= 0 && inv.status !== "void";
  const title = invoiceTitle(inv);
  const summary = taxSummary(lines);
  const verify = await invoiceVerifyUrl(inv);
  const [original] = inv.originalInvoiceId ? await db.select({ number: schema.invoices.number, etimsRef: schema.invoices.etimsRef }).from(schema.invoices).where(eq(schema.invoices.id, inv.originalInvoiceId)) : [];
  const till = b.str("PAYBILL_OR_TILL");
  const back = staff ? { href: "/admin/invoices", label: "Back to invoices" } : { href: `/account/invoices/${inv.id}`, label: "Back to invoice" };
  return (
    <DocPage tax b={b} back={back} title={`${inv.number} AUVIRA ${title.toLowerCase()}`}>
      <DocSheet b={b} tradingName docLabel={settled ? `${title} and receipt` : title} reference={inv.number}>
        {(settled || inv.status === "void") && (
          <p className={`absolute right-[16mm] top-[40mm] rotate-[-8deg] rounded-[6px] border-[2.5px] px-3 py-1 text-[13pt] font-extrabold uppercase tracking-[0.18em] ${settled ? "border-[#6f7a0f] text-[#6f7a0f]" : "border-danger/70 text-danger/80"}`}>
            {settled ? "Paid" : "Void"}
          </p>
        )}
        <div className="grid grid-cols-[1.3fr_1fr] gap-[10mm]">
          <div>
            <p className="label text-[7.5pt] text-ink-soft">Billed to</p>
            <p className="mt-1.5 text-[11pt] font-bold">{inv.buyerName}</p>
            {inv.buyerKraPin && <p className="text-ink-soft">KRA PIN {inv.buyerKraPin}</p>}
            {booking && <p className="text-ink-soft">{booking.area}, Nairobi</p>}
          </div>
          <dl className="grid h-fit grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-[10px] bg-mist p-[5mm] text-[9pt]">
            <dt className="text-ink-soft">{credit ? "Credit note no." : "Invoice no."}</dt><dd className="text-right font-semibold">{inv.number}</dd>
            {original && <><dt className="text-ink-soft">Reverses</dt><dd className="text-right">{original.number}</dd></>}
            <dt className="text-ink-soft">Date issued</dt><dd className="text-right">{formatDate(inv.issuedAt)}</dd>
            {booking && <><dt className="text-ink-soft">Booking</dt><dd className="text-right">{booking.ref}</dd></>}
            <dt className="text-ink-soft">Seller PIN</dt><dd className="text-right">{b.str("KRA_PIN") ?? "—"}</dd>
            <dt className="text-ink-soft">CU invoice no.</dt><dd className="text-right">{inv.etimsRcptNo ? `${inv.etimsSdcId ?? ""}/${inv.etimsRcptNo}` : "Pending"}</dd>
          </dl>
        </div>

        <table className="mt-[8mm] w-full text-[9.5pt]">
          <thead>
            <tr className="bg-navy text-left text-[8pt] uppercase tracking-[0.08em] text-white">
              <th className="w-[8mm] px-2 py-2 font-semibold">#</th>
              <th className="px-2 py-2 font-semibold">Description</th>
              <th className="px-2 py-2 text-right font-semibold">Qty</th>
              <th className="px-2 py-2 text-right font-semibold">Unit price</th>
              <th className="px-2 py-2 text-center font-semibold">Tax</th>
              <th className="px-2 py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.id} className="border-b border-line align-top">
                <td className="px-2 py-2 text-ink-soft">{i + 1}</td>
                <td className="px-2 py-2">{l.description}</td>
                <td className="px-2 py-2 text-right">{l.quantity}</td>
                <td className="whitespace-nowrap px-2 py-2 text-right">{formatKES(shownUnitCents(inv, l))}</td>
                <td className="px-2 py-2 text-center">{l.taxType}</td>
                <td className="whitespace-nowrap px-2 py-2 text-right font-semibold">{formatKES(shownLineCents(inv, l))}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-[5mm] grid grid-cols-[1fr_78mm] gap-[8mm] break-inside-avoid">
          <div>
            <p className="label text-[7.5pt] text-ink-soft">Tax summary</p>
            <table className="mt-1.5 w-full text-[8.5pt]">
              <thead>
                <tr className="border-b border-line text-left text-ink-soft">
                  <th className="py-1 font-semibold">Tax type</th>
                  <th className="py-1 text-right font-semibold">Taxable</th>
                  <th className="py-1 text-right font-semibold">VAT</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((r) => (
                  <tr key={r.type} className="border-b border-line">
                    <td className="py-1">{r.type} · {r.label}</td>
                    <td className="py-1 text-right">{formatKES(r.taxable)}</td>
                    <td className="py-1 text-right">{formatKES(r.tax)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-[7.5pt] text-ink-soft">{inv.vatRegistered ? (inv.taxInclusive ? "Prices include VAT at the rate shown." : "VAT is added to the prices shown.") : "AUVIRA is not registered for VAT: no VAT is charged (KRA tax type D, Non-VAT)."}</p>
          </div>
          <dl className="grid h-fit grid-cols-2 gap-y-1 text-[9.5pt]">
            <dt className="text-ink-soft">Net amount</dt><dd className="text-right">{formatKES(inv.subtotalCents)}</dd>
            <dt className="text-ink-soft">VAT</dt><dd className="text-right">{inv.vatCents ? formatKES(inv.vatCents) : "Not charged"}</dd>
            <dt className="font-semibold">{credit ? "Total credited" : "Total"}</dt><dd className="text-right font-semibold">{formatKES(inv.totalCents)}</dd>
            {!credit && (
              <>
                <dt className="text-ink-soft">Paid</dt><dd className="text-right">{formatKES(inv.paidCents)}</dd>
                <dt className="col-span-2 mt-1.5 flex items-center justify-between rounded-[8px] bg-navy px-3 py-2 text-white">
                  <span className="font-semibold">Balance due</span>
                  <span className="text-[13pt] font-extrabold text-lime">{formatKES(Math.max(balance, 0))}</span>
                </dt>
              </>
            )}
          </dl>
        </div>

        <div className="mt-[7mm] flex items-start gap-[6mm] break-inside-avoid rounded-[10px] border border-line p-[5mm] text-[8.5pt]">
          {verify ? <QrCode value={verify} size={92} label="KRA eTIMS verification QR code" /> : <div className="grid size-[92px] shrink-0 place-items-center rounded-[6px] bg-mist text-center text-[7pt] text-ink-soft">QR code once signed by KRA</div>}
          <div className="grid flex-1 grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
            <p className="col-span-2 mb-1 font-bold">KRA eTIMS control unit information</p>
            <span className="text-ink-soft">CU serial no.</span><span className="font-mono">{inv.etimsSdcId ?? "Pending"}</span>
            <span className="text-ink-soft">CU invoice no.</span><span className="font-mono">{inv.etimsRcptNo ? `${inv.etimsSdcId ?? ""}/${inv.etimsRcptNo}` : "Pending"}</span>
            <span className="text-ink-soft">Internal data</span><span className="break-all font-mono">{inv.etimsInternalData ?? "—"}</span>
            <span className="text-ink-soft">Receipt signature</span><span className="break-all font-mono">{inv.etimsSignature ?? "—"}</span>
            <span className="text-ink-soft">Date and time</span><span>{inv.etimsSignedAt ? formatDate(inv.etimsSignedAt, true) : "—"}</span>
            {original?.etimsRef && <><span className="text-ink-soft">Original CU invoice</span><span className="font-mono">{original.etimsRef}</span></>}
            {!verify && <p className="col-span-2 mt-1 text-ink-soft">This {title.toLowerCase()} is being registered with KRA. A copy with KRA&apos;s details and QR code is available from your account once it is signed.</p>}
          </div>
        </div>

        {paid.length > 0 && (
          <div className="mt-[7mm] break-inside-avoid">
            <p className="label text-[7.5pt] text-ink-soft">Payments received</p>
            <table className="mt-1.5 w-full text-[9pt]">
              <tbody>
                {paid.map((p) => (
                  <tr key={p.id} className="border-b border-line">
                    <td className="py-1.5">{formatDate(p.createdAt, true)}</td>
                    <td className="py-1.5">M-Pesa{p.receipt ? ` · ${p.receipt}` : ""}</td>
                    <td className="py-1.5 text-right font-semibold">{formatKES(p.amountCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!credit && !settled && inv.status !== "void" && (
          <div className="mt-[7mm] break-inside-avoid rounded-[10px] border-2 border-lime p-[5mm] text-[9.5pt]">
            <p className="font-bold">How to pay</p>
            <p className="mt-1">Pay by M-Pesa from your AUVIRA account: open this invoice and approve the prompt on your phone.{till ? ` Or pay to ${till}, using ${inv.number} as the account number.` : ""}</p>
          </div>
        )}
        <p className="mt-[8mm] text-[9pt] text-ink-soft">Thank you for choosing AUVIRA.</p>
      </DocSheet>
    </DocPage>
  );
}
