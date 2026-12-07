import "server-only";
import { and, asc, eq, inArray, isNull, lt } from "drizzle-orm";
import { getDb, schema } from "../db";
import { audit, type Actor } from "../audit";
import { getBusiness } from "../business";
import { nextNumber, DomainError } from "./commerce";
import { findService } from "@/config/services";
import { ETIMS_API, ETIMS_CODES, isKraPin, itemCode, itemPayload, salePayload, verifyUrl, type TaxType } from "@/lib/etims";

/**
 * KRA eTIMS through OSCU (online sales control unit, system-to-system).
 *
 * Connected when the business KRA PIN is set and ETIMS_DEVICE_SERIAL (the
 * device serial KRA issues on OSCU registration) is in the environment.
 * Then every invoice is signed by KRA as soon as it is issued; failures are
 * retried daily and shown in Admin → Invoices. Until then invoices stay
 * "pending": finance can submit them in the KRA eTIMS portal and record the
 * control unit details here, or export them as CSV.
 */

type Invoice = typeof schema.invoices.$inferSelect;
const SYSTEM = { id: "auvira-system", name: "AUVIRA" };
const MAX_ATTEMPTS = 10;

export class EtimsError extends Error {
  constructor(message: string, public code?: string) {
    super(message);
    this.name = "EtimsError";
  }
}

export function etimsEnv(): "sandbox" | "production" {
  return process.env.ETIMS_ENV === "sandbox" ? "sandbox" : "production";
}

async function config() {
  const b = await getBusiness();
  return {
    env: etimsEnv(),
    base: (process.env.ETIMS_API_BASE ?? ETIMS_API[etimsEnv()]).replace(/\/$/, ""),
    tin: (b.str("KRA_PIN") ?? "").trim().toUpperCase(),
    branchId: b.str("ETIMS_BRANCH_ID") || "00",
    deviceSerial: process.env.ETIMS_DEVICE_SERIAL ?? "",
    itemClass: b.str("ETIMS_ITEM_CLASS") ?? "",
    trader: { name: b.str("LEGAL_ENTITY") ?? "AUVIRA", address: b.str("OFFICE_ADDRESS") },
  };
}

/** What is still missing before invoices can go to KRA automatically. */
export async function etimsReadiness(): Promise<{ live: boolean; missing: string[]; env: "sandbox" | "production" }> {
  const c = await config();
  const missing: string[] = [];
  if (!isKraPin(c.tin)) missing.push("Your KRA PIN (Settings)");
  if (!c.itemClass) missing.push("KRA item classification code (Settings)");
  if (!c.deviceSerial) missing.push("OSCU device serial from KRA (ETIMS_DEVICE_SERIAL on Vercel)");
  return { live: missing.length === 0, missing, env: c.env };
}

/** Link printed as a QR code on signed invoices. */
export async function invoiceVerifyUrl(inv: Pick<Invoice, "etimsSignature">) {
  if (!inv.etimsSignature) return null;
  const c = await config();
  return verifyUrl(c.env, c.tin, c.branchId, inv.etimsSignature);
}

type Device = typeof schema.etimsDevice.$inferSelect;

async function post<T>(c: Awaited<ReturnType<typeof config>>, path: string, body: object, cmcKey?: string | null): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${c.base}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", tin: c.tin, bhfId: c.branchId, ...(cmcKey ? { cmcKey } : {}) },
      body: JSON.stringify({ tin: c.tin, bhfId: c.branchId, ...body }),
      signal: AbortSignal.timeout(25000),
    });
  } catch (e) {
    throw new EtimsError(`KRA eTIMS could not be reached (${(e as Error).message}). It will be retried.`, "network");
  }
  const j = (await res.json().catch(() => null)) as { resultCd?: string; resultMsg?: string; data?: unknown } | null;
  if (!res.ok || !j) throw new EtimsError(`KRA eTIMS answered HTTP ${res.status}.`, `http_${res.status}`);
  if (j.resultCd !== ETIMS_CODES.ok) throw new EtimsError(`KRA eTIMS: ${j.resultMsg ?? "rejected"} (code ${j.resultCd}).`, j.resultCd);
  return j.data as T;
}

/** The OSCU device: initialised once with KRA, which returns the communication key. */
async function device(c: Awaited<ReturnType<typeof config>>): Promise<Device> {
  const db = await getDb();
  const id = `${c.env}:${c.tin}:${c.branchId}`;
  const [d] = await db.select().from(schema.etimsDevice).where(eq(schema.etimsDevice.id, id));
  if (d?.cmcKey && d.deviceSerial === c.deviceSerial) return d;
  const data = await post<{ info?: { cmcKey?: string; sdcId?: string; mrcNo?: string } }>(c, "/selectInitOsdcInfo", { dvcSrlNo: c.deviceSerial });
  const info = data?.info;
  if (!info?.cmcKey) throw new EtimsError("KRA eTIMS did not return a communication key for this device.");
  const row = { id, env: c.env, tin: c.tin, branchId: c.branchId, deviceSerial: c.deviceSerial, sdcId: info.sdcId ?? null, mrcNo: info.mrcNo ?? null, cmcKey: info.cmcKey };
  await db.insert(schema.etimsDevice).values(row).onConflictDoUpdate({ target: schema.etimsDevice.id, set: row });
  await audit(null, "etims_device_initialised", "etims", null, { env: c.env, branchId: c.branchId, sdcId: row.sdcId });
  return { ...row, initializedAt: new Date() };
}

/** One KRA item per service and tax band, registered the first time it is sold. */
async function item(c: Awaited<ReturnType<typeof config>>, dev: Device, service: string, taxType: TaxType, priceCents: number) {
  const db = await getDb();
  const key = `${service}:${taxType}`;
  let [row] = await db.select().from(schema.etimsItems).where(eq(schema.etimsItems.key, key));
  if (!row) {
    const name = service === "general" ? "Cleaning services" : findService(service)?.service.name ?? "Cleaning services";
    [row] = await db
      .insert(schema.etimsItems)
      .values({ key, itemCode: itemCode(await nextNumber("etims-item")), itemClassCode: c.itemClass, taxType, name })
      .onConflictDoNothing()
      .returning();
    if (!row) [row] = await db.select().from(schema.etimsItems).where(eq(schema.etimsItems.key, key));
  }
  if (!row.registeredAt) {
    await post(c, "/saveItem", itemPayload({ itemCode: row.itemCode, itemClassCode: row.itemClassCode, name: row.name, taxType, priceCents, user: SYSTEM }), dev.cmcKey);
    await db.update(schema.etimsItems).set({ registeredAt: new Date() }).where(eq(schema.etimsItems.key, key));
  }
  return row;
}

/** Which service an invoice sells, for its KRA item. */
async function serviceOf(inv: Invoice): Promise<string> {
  const db = await getDb();
  if (inv.bookingId) {
    const [b] = await db.select({ s: schema.bookings.serviceSlug }).from(schema.bookings).where(eq(schema.bookings.id, inv.bookingId));
    if (b?.s && findService(b.s)) return b.s;
  }
  if (inv.contractId) {
    const [k] = await db.select({ s: schema.cleaningContracts.serviceSlug }).from(schema.cleaningContracts).where(eq(schema.cleaningContracts.id, inv.contractId));
    if (k?.s && findService(k.s)) return k.s;
  }
  if (inv.quoteRequestId) {
    const [q] = await db.select({ s: schema.quoteRequests.serviceSlug }).from(schema.quoteRequests).where(eq(schema.quoteRequests.id, inv.quoteRequestId));
    if (q?.s && findService(q.s)) return q.s;
  }
  return "general";
}

/** yyyyMMddHHmmss (Nairobi) → Date. */
const fromEtimsDate = (s: string | undefined) => (s && /^\d{14}$/.test(s) ? new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10)}:${s.slice(10, 12)}:${s.slice(12, 14)}+03:00`) : new Date());

export type SubmitResult = { outcome: "submitted" | "skipped" | "failed"; message?: string };

/** Sends one invoice (or credit note) to KRA and stores the signature. Safe to call repeatedly. */
export async function submitInvoice(invoiceId: string): Promise<SubmitResult> {
  const db = await getDb();
  const [inv] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, invoiceId));
  if (!inv) return { outcome: "skipped", message: "Invoice not found." };
  if (inv.etimsStatus === "submitted") return { outcome: "skipped", message: "Already signed by KRA." };
  const ready = await etimsReadiness();
  if (!ready.live) return { outcome: "skipped", message: `eTIMS is not connected: ${ready.missing.join(", ")}.` };
  const c = await config();
  try {
    let original: Invoice | undefined;
    if (inv.kind === "credit_note") {
      [original] = inv.originalInvoiceId ? await db.select().from(schema.invoices).where(eq(schema.invoices.id, inv.originalInvoiceId)) : [];
      if (!original?.etimsInvoiceNo || original.etimsStatus !== "submitted") throw new EtimsError("The original invoice must be signed by KRA before its credit note.", "order");
    }
    const dev = await device(c);
    // Our eTIMS invoice number is allocated once and reused on every retry.
    let invoiceNo = inv.etimsInvoiceNo;
    if (invoiceNo == null) {
      const n = await nextNumber(`etims-invoice:${c.env}:${c.branchId}`);
      const set = await db.update(schema.invoices).set({ etimsInvoiceNo: n }).where(and(eq(schema.invoices.id, inv.id), isNull(schema.invoices.etimsInvoiceNo))).returning({ n: schema.invoices.etimsInvoiceNo });
      invoiceNo = set[0]?.n ?? (await db.select({ n: schema.invoices.etimsInvoiceNo }).from(schema.invoices).where(eq(schema.invoices.id, inv.id)))[0].n!;
    }
    const lines = await db.select().from(schema.invoiceLines).where(eq(schema.invoiceLines.invoiceId, inv.id)).orderBy(asc(schema.invoiceLines.id));
    const service = await serviceOf(inv);
    const withItems = [];
    for (const l of lines) {
      const it = await item(c, dev, service, l.taxType as TaxType, l.grossUnitCents ?? l.unitCents);
      withItems.push({
        description: l.description, quantity: l.quantity, unitCents: l.unitCents, taxType: l.taxType as TaxType,
        grossUnitCents: l.grossUnitCents ?? l.unitCents, grossCents: l.grossCents ?? l.quantity * l.unitCents, taxCents: l.taxCents, netCents: (l.grossCents ?? l.quantity * l.unitCents) - l.taxCents,
        itemCode: it.itemCode, itemClassCode: it.itemClassCode,
      });
      if (l.itemCode !== it.itemCode) await db.update(schema.invoiceLines).set({ itemCode: it.itemCode }).where(eq(schema.invoiceLines.id, l.id));
    }
    const [cust] = await db.select({ phone: schema.users.phone }).from(schema.users).where(eq(schema.users.id, inv.customerId));
    const payload = salePayload({
      invoiceNo,
      ourNumber: inv.number,
      originalInvoiceNo: original?.etimsInvoiceNo ?? null,
      refundReason: inv.creditReason,
      buyerPin: isKraPin(inv.buyerKraPin) ? inv.buyerKraPin!.toUpperCase() : null,
      buyerName: inv.buyerName,
      buyerPhone: cust?.phone ?? null,
      issuedAt: inv.issuedAt,
      paidInFull: inv.kind === "invoice" && inv.paidCents >= inv.totalCents,
      lines: withItems,
      user: SYSTEM,
      trader: c.trader,
    });
    const r = await post<{ curRcptNo?: number; totRcptNo?: number; intrlData?: string; rcptSign?: string; sdcDateTime?: string }>(c, "/saveTrnsSalesOsdc", payload, dev.cmcKey);
    if (!r?.rcptSign) throw new EtimsError("KRA eTIMS accepted the invoice but returned no signature.");
    await db
      .update(schema.invoices)
      .set({
        etimsStatus: "submitted",
        etimsSource: "oscu",
        etimsRcptNo: r.curRcptNo ?? null,
        etimsTotalRcptNo: r.totRcptNo ?? null,
        etimsInternalData: r.intrlData ?? null,
        etimsSignature: r.rcptSign,
        etimsSdcId: dev.sdcId,
        etimsMrcNo: dev.mrcNo,
        etimsSignedAt: fromEtimsDate(r.sdcDateTime),
        etimsRef: `${dev.sdcId ?? "CU"}/${r.curRcptNo ?? invoiceNo}`,
        etimsError: null,
        etimsAttempts: inv.etimsAttempts + 1,
        etimsLastAttemptAt: new Date(),
      })
      .where(eq(schema.invoices.id, inv.id));
    await audit(null, "etims_submitted", "invoice", inv.id, { number: inv.number, etimsInvoiceNo: invoiceNo, rcptNo: r.curRcptNo });
    return { outcome: "submitted" };
  } catch (e) {
    const message = e instanceof EtimsError ? e.message : `eTIMS submission failed: ${(e as Error).message}`;
    await db.update(schema.invoices).set({ etimsStatus: "failed", etimsError: message.slice(0, 500), etimsAttempts: inv.etimsAttempts + 1, etimsLastAttemptAt: new Date() }).where(eq(schema.invoices.id, inv.id));
    await audit(null, "etims_failed", "invoice", inv.id, { number: inv.number, message });
    return { outcome: "failed", message };
  }
}

/** Daily: resend anything KRA has not signed yet (invoices before their credit notes). */
export async function retryPending(): Promise<{ submitted: number; failed: number; skipped: number }> {
  const out = { submitted: 0, failed: 0, skipped: 0 };
  if (!(await etimsReadiness()).live) return out;
  const db = await getDb();
  const rows = await db
    .select({ id: schema.invoices.id, kind: schema.invoices.kind })
    .from(schema.invoices)
    // "exported" invoices are being handled in the KRA portal by finance, so they are never sent twice.
    .where(and(inArray(schema.invoices.etimsStatus, ["pending", "failed"]), lt(schema.invoices.etimsAttempts, MAX_ATTEMPTS)))
    .orderBy(asc(schema.invoices.issuedAt))
    .limit(200);
  rows.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "invoice" ? -1 : 1));
  for (const r of rows) out[(await submitInvoice(r.id)).outcome]++;
  return out;
}

/** Finance submitted the invoice in the KRA eTIMS portal: record what the control unit printed. */
export async function recordManual(actor: Actor, invoiceId: string, d: { sdcId: string; rcptNo: number; internalData?: string | null; signature: string; signedAt?: Date | null }) {
  if (!d.sdcId.trim() || !d.signature.trim() || !Number.isInteger(d.rcptNo) || d.rcptNo <= 0) throw new DomainError("Enter the CU serial number, CU invoice number and receipt signature exactly as KRA shows them.");
  const db = await getDb();
  const [inv] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, invoiceId));
  if (!inv) throw new DomainError("Invoice not found.", "not_found");
  if (inv.etimsStatus === "submitted" && inv.etimsSource === "oscu") throw new DomainError("This invoice was already signed by KRA automatically.");
  await db
    .update(schema.invoices)
    .set({
      etimsStatus: "submitted",
      etimsSource: "manual",
      etimsSdcId: d.sdcId.trim().toUpperCase(),
      etimsRcptNo: d.rcptNo,
      etimsInternalData: d.internalData?.trim() || null,
      etimsSignature: d.signature.trim().toUpperCase(),
      etimsSignedAt: d.signedAt ?? new Date(),
      etimsRef: `${d.sdcId.trim().toUpperCase()}/${d.rcptNo}`,
      etimsError: null,
    })
    .where(eq(schema.invoices.id, inv.id));
  await audit(actor, "etims_recorded", "invoice", inv.id, { number: inv.number, sdcId: d.sdcId, rcptNo: d.rcptNo });
}

/**
 * Cancels an invoice the KRA way: a credit note for the full amount that
 * references it. The invoice is marked void; any money already paid is refunded
 * by finance as usual.
 */
export async function issueCreditNote(actor: Actor, invoiceId: string, reason: string) {
  if (!ETIMS_CODES.refundReasons[reason]) throw new DomainError("Choose a reason.");
  const db = await getDb();
  const [inv] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, invoiceId));
  if (!inv || inv.kind !== "invoice") throw new DomainError("Invoice not found.", "not_found");
  if (inv.status === "void") throw new DomainError("This invoice is already cancelled.");
  // An invoice KRA never signed needs no credit note at KRA: both are kept off eTIMS.
  const signed = inv.etimsStatus === "submitted";
  const moved = await db
    .update(schema.invoices)
    .set({ status: "void", ...(signed ? {} : { etimsStatus: "not_required" }) })
    .where(and(eq(schema.invoices.id, inv.id), eq(schema.invoices.status, inv.status)))
    .returning({ id: schema.invoices.id });
  if (!moved.length) throw new DomainError("This invoice changed. Refresh and try again.", "conflict");
  const lines = await db.select().from(schema.invoiceLines).where(eq(schema.invoiceLines.invoiceId, inv.id)).orderBy(asc(schema.invoiceLines.id));
  const year = new Date().getFullYear();
  const [cn] = await db
    .insert(schema.invoices)
    .values({
      number: `AUV-CRN-${year}-${String(await nextNumber(`credit-${year}`)).padStart(5, "0")}`,
      kind: "credit_note",
      originalInvoiceId: inv.id,
      creditReason: reason,
      bookingId: inv.bookingId,
      quoteRequestId: inv.quoteRequestId,
      contractId: inv.contractId,
      customerId: inv.customerId,
      buyerName: inv.buyerName,
      buyerKraPin: inv.buyerKraPin,
      subtotalCents: inv.subtotalCents,
      vatCents: inv.vatCents,
      totalCents: inv.totalCents,
      taxInclusive: inv.taxInclusive,
      vatRegistered: inv.vatRegistered,
      status: "credit",
      etimsStatus: signed ? "pending" : "not_required",
    })
    .returning();
  await db.insert(schema.invoiceLines).values(lines.map(({ id: _id, invoiceId: _inv, ...l }) => ({ ...l, invoiceId: cn.id })));
  await audit(actor, "credit_note", "invoice", inv.id, { creditNote: cn.number, reason });
  return cn;
}

/** CSV of invoices not yet signed by KRA, with the tax bands, for submitting in the eTIMS portal. */
export async function exportPendingCsv() {
  const db = await getDb();
  const rows = await db.select().from(schema.invoices).where(inArray(schema.invoices.etimsStatus, ["pending", "failed"])).orderBy(asc(schema.invoices.issuedAt));
  const head = "type,number,original_invoice,issued_at,buyer_name,buyer_kra_pin,tax_type,taxable_kes,vat_kes,total_kes";
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const body = [];
  for (const r of rows) {
    const lines = await db.select().from(schema.invoiceLines).where(eq(schema.invoiceLines.invoiceId, r.id));
    const types = [...new Set(lines.map((l) => l.taxType))].join("+") || "D";
    body.push(
      [r.kind === "credit_note" ? "credit note" : "invoice", r.number, r.originalInvoiceId ? (await db.select({ n: schema.invoices.number }).from(schema.invoices).where(eq(schema.invoices.id, r.originalInvoiceId)))[0]?.n ?? "" : "", r.issuedAt.toISOString(), r.buyerName, r.buyerKraPin, types, r.totalCents / 100, r.vatCents / 100, r.totalCents / 100].map(esc).join(","),
    );
  }
  return { csv: [head, ...body].join("\n"), ids: rows.map((r) => r.id) };
}

export async function markExported(actor: Actor, ids: string[]) {
  const db = await getDb();
  if (ids.length) await db.update(schema.invoices).set({ etimsStatus: "exported" }).where(and(inArray(schema.invoices.id, ids), inArray(schema.invoices.etimsStatus, ["pending", "failed"])));
  await audit(actor, "etims_export", "invoice", null, { count: ids.length });
}
