import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { DEMO_PHONES } from "@/server/db/seed";
import { acceptBookingPrice, createBooking, createQuoteRequest, issueInvoice, priceBooking, respondToQuote, sendQuote } from "@/server/services/commerce";
import { issueCreditNote, recordManual, retryPending, submitInvoice, invoiceVerifyUrl } from "@/server/services/etims";
import { bookingSchema, quoteSchema } from "@/lib/schemas";
import { etimsDateTime, isKraPin, itemCode, salePayload, taxLine, taxTotals } from "@/lib/etims";
import { taxSummary } from "@/lib/invoice-view";

const L = (unitCents: number, quantity = 1) => ({ description: "Deep cleaning", quantity, unitCents });

describe("KRA tax maths", () => {
  it("works VAT out of an inclusive price, and adds it to an exclusive one", () => {
    expect(taxLine(L(580000), "B", true)).toMatchObject({ grossCents: 580000, taxCents: 80000, netCents: 500000 });
    expect(taxLine(L(500000), "B", false)).toMatchObject({ grossUnitCents: 580000, grossCents: 580000, taxCents: 80000 });
    expect(taxLine(L(500000), "D", true)).toMatchObject({ grossCents: 500000, taxCents: 0 });
    expect(taxLine(L(500000), "E", false)).toMatchObject({ grossCents: 540000, taxCents: 40000 });
  });
  it("rounds per unit so quantity × price always equals the line", () => {
    const l = taxLine(L(33333, 3), "B", false); // KES 333.33 × 3 + VAT
    expect(l.grossUnitCents).toBe(38666);
    expect(l.grossCents).toBe(3 * 38666);
    expect(l.taxCents).toBe(3 * 38666 - 3 * 33333);
    const t = taxTotals([l, taxLine(L(100000), "A", true)]);
    expect(t.bands.B.taxable).toBe(115998);
    expect(t.bands.A).toEqual({ taxable: 100000, tax: 0 });
    expect(t.total).toBe(215998);
    expect(t.net + t.tax).toBe(t.total);
  });
  it("builds the eTIMS sale and credit-note payloads", () => {
    const lines = [{ ...taxLine(L(580000), "B", true), itemCode: itemCode(1), itemClassCode: "12345678" }];
    const sale = salePayload({ invoiceNo: 7, ourNumber: "AUV-INV-2026-00007", buyerName: "Acme Ltd", buyerPin: "P051234567X", issuedAt: new Date("2026-12-07T09:30:00Z"), paidInFull: false, lines, user: { id: "u", name: "AUVIRA" }, trader: { name: "LassElan (E.A) Limited" } });
    expect(sale).toMatchObject({ invcNo: 7, orgInvcNo: 0, rcptTyCd: "S", pmtTyCd: "02", custTin: "P051234567X", taxblAmtB: 5800, taxAmtB: 800, taxRtB: 16, totTaxblAmt: 5800, totTaxAmt: 800, totAmt: 5800, totItemCnt: 1, cfmDt: "20261207123000", salesDt: "20261207" });
    expect(sale.itemList[0]).toMatchObject({ itemCd: "KE3NTU0000001", taxTyCd: "B", prc: 5800, qty: 1, taxblAmt: 5800, taxAmt: 800 });
    const cn = salePayload({ invoiceNo: 8, ourNumber: "AUV-CRN-2026-00001", originalInvoiceNo: 7, refundReason: "06", buyerName: "Acme Ltd", issuedAt: new Date(), paidInFull: false, lines, user: { id: "u", name: "AUVIRA" }, trader: { name: "X" } });
    expect(cn).toMatchObject({ rcptTyCd: "R", orgInvcNo: 7, rfdRsnCd: "06" });
    expect(etimsDateTime(new Date("2026-01-01T21:00:00Z"))).toBe("20260102000000"); // Nairobi is UTC+3
    expect(isKraPin("p051234567x")).toBe(true);
    expect(isKraPin("12345")).toBe(false);
  });
});

async function setting(key: string, value: unknown) {
  const db = await getDb();
  await db.insert(schema.businessSettings).values({ key, value }).onConflictDoUpdate({ target: schema.businessSettings.key, set: { value } });
}

describe("KRA-compliant invoices", () => {
  const env = { ...process.env };
  afterAll(async () => {
    process.env = env;
    vi.unstubAllGlobals();
    await setting("VAT_STATUS", "not_registered");
  });

  it("issues Non-VAT invoices until the business is VAT-registered, then 16% VAT that matches the quotation", async () => {
    const db = await getDb();
    const [cu] = await db.select().from(schema.users).where(eq(schema.users.phone, DEMO_PHONES.customer));
    const user = { id: cu.id, roles: ["customer"] };
    const ops = { id: "ops-test", roles: ["operations"] };
    const book = () => createBooking(user, bookingSchema.parse({ onsiteConfirmed: "on", serviceSlug: "deep-cleaning", area: "Kilimani", address: "Flat 1", propertyType: "Apartment", bedrooms: "2", bathrooms: "1", frequency: "one_time", date: "2027-05-05", timeWindow: "Any time", contactName: "Test Customer", contactPhone: "0700 000 101" }));

    await setting("VAT_STATUS", "not_registered");
    const b1 = await book();
    await priceBooking(ops, b1.id, 580000, 0);
    const i1 = await acceptBookingPrice(user, b1.id);
    expect(i1).toMatchObject({ totalCents: 580000, vatCents: 0, subtotalCents: 580000, vatRegistered: false, taxInclusive: true });
    const [l1] = await db.select().from(schema.invoiceLines).where(eq(schema.invoiceLines.invoiceId, i1.id));
    expect(l1).toMatchObject({ taxType: "D", taxCents: 0, grossCents: 580000 });

    await setting("VAT_STATUS", "registered");
    const b2 = await book();
    await priceBooking(ops, b2.id, 580000, 0);
    const i2 = await acceptBookingPrice(user, b2.id);
    // The customer pays the price they agreed: VAT is inside it.
    expect(i2).toMatchObject({ totalCents: 580000, vatCents: 80000, subtotalCents: 500000, vatRegistered: true });

    const qr = await createQuoteRequest(user, quoteSchema.parse({ contactName: "Site Lead", contactPhone: "0700000101", projectType: "Office", area: "Westlands", siteAddress: "Tower D", scope: "Office deep clean across three floors.", buyerKraPin: "P051234567X" }));
    const q = await sendQuote(ops, qr.id, { scope: "Three floors", validUntil: "2099-01-01", lines: [{ description: "Floor clean", quantity: 3, unitCents: 33333 }, { description: "Windows", quantity: 12.5, unit: "m²", unitCents: 15000 }] });
    const i3 = await respondToQuote(user, q.id, true);
    expect(i3!.totalCents).toBe(q.amountCents); // invoice = quotation, to the cent
    expect(i3!.vatCents).toBe(q.vatCents);
    const lines3 = await db.select().from(schema.invoiceLines).where(eq(schema.invoiceLines.invoiceId, i3!.id));
    expect(taxSummary(lines3)).toEqual([expect.objectContaining({ type: "B", taxable: i3!.totalCents, tax: i3!.vatCents })]);
  });

  it("sends invoices to KRA eTIMS, stores the signature, retries failures and reverses with credit notes", async () => {
    const db = await getDb();
    await setting("KRA_PIN", "P051640845D");
    await setting("ETIMS_ITEM_CLASS", "85121800");
    process.env.ETIMS_DEVICE_SERIAL = "DEV-TEST-1";
    process.env.ETIMS_ENV = "sandbox";
    process.env.ETIMS_API_BASE = "https://kra.test/etims-api";

    let receipt = 0, down = false;
    const calls: { path: string; body: Record<string, unknown>; headers: Record<string, string> }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      const path = url.replace("https://kra.test/etims-api", "");
      calls.push({ path, body: JSON.parse(String(init.body)), headers: init.headers as Record<string, string> });
      if (down) return new Response("busy", { status: 503 });
      const ok = (data: unknown) => Response.json({ resultCd: "000", resultMsg: "It is succeeded", data });
      if (path === "/selectInitOsdcInfo") return ok({ info: { cmcKey: "CMC-SECRET", sdcId: "KRACU0100000001", mrcNo: "WIS00000001" } });
      if (path === "/saveItem") return ok(null);
      if (path === "/saveTrnsSalesOsdc") { receipt++; return ok({ curRcptNo: receipt, totRcptNo: receipt, intrlData: `INTERNAL${receipt}`, rcptSign: `SIGN${receipt}ABCD`, sdcDateTime: "20261207101500" }); }
      return Response.json({ resultCd: "999", resultMsg: "unknown" });
    }));

    const invs = await db.select().from(schema.invoices).where(eq(schema.invoices.kind, "invoice"));
    const inv = invs.find((i) => i.etimsStatus === "pending")!;
    const r = await submitInvoice(inv.id);
    expect(r).toEqual({ outcome: "submitted" });
    const [signed] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, inv.id));
    expect(signed).toMatchObject({ etimsStatus: "submitted", etimsSource: "oscu", etimsRcptNo: 1, etimsSdcId: "KRACU0100000001", etimsSignature: "SIGN1ABCD" });
    expect(await invoiceVerifyUrl(signed)).toBe("https://etims-sbx.kra.go.ke/common/link/etims/receipt/indexEtimsReceiptData?Data=P051640845D00SIGN1ABCD");
    const sale = calls.find((c) => c.path === "/saveTrnsSalesOsdc")!;
    expect(sale.headers).toMatchObject({ tin: "P051640845D", bhfId: "00", cmcKey: "CMC-SECRET" });
    expect(sale.body).toMatchObject({ trdInvcNo: inv.number, totAmt: inv.totalCents / 100 });
    expect(calls.filter((c) => c.path === "/saveItem").length).toBeGreaterThanOrEqual(1);
    expect((await submitInvoice(inv.id)).outcome).toBe("skipped"); // never signed twice

    // KRA down: marked failed with a reason, then the daily retry signs it.
    down = true;
    const other = invs.find((i) => i.id !== inv.id && i.etimsStatus === "pending")!;
    const f = await submitInvoice(other.id);
    expect(f.outcome).toBe("failed");
    const [failed] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, other.id));
    expect(failed.etimsError).toMatch(/HTTP 503/);
    down = false;
    const retried = await retryPending();
    expect(retried.submitted).toBeGreaterThanOrEqual(1);
    const [now] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, other.id));
    expect(now.etimsStatus).toBe("submitted");
    expect(now.etimsInvoiceNo).toBe(failed.etimsInvoiceNo); // same eTIMS number on the retry

    // A credit note cancels a signed invoice and references it at KRA.
    const cn = await issueCreditNote({ id: "fin", roles: ["finance"] }, inv.id, "06");
    expect(cn).toMatchObject({ kind: "credit_note", totalCents: inv.totalCents, etimsStatus: "pending" });
    expect((await submitInvoice(cn.id)).outcome).toBe("submitted");
    const cnSale = calls.filter((c) => c.path === "/saveTrnsSalesOsdc").at(-1)!;
    expect(cnSale.body).toMatchObject({ rcptTyCd: "R", orgInvcNo: signed.etimsInvoiceNo, rfdRsnCd: "06" });
    const [voided] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, inv.id));
    expect(voided.status).toBe("void");
    await expect(issueCreditNote({ id: "fin", roles: ["finance"] }, inv.id, "06")).rejects.toThrow(/already cancelled/);
  });

  it("records eTIMS details entered from the KRA portal", async () => {
    delete process.env.ETIMS_DEVICE_SERIAL; // not connected: manual route
    const db = await getDb();
    const [cu] = await db.select().from(schema.users).where(eq(schema.users.phone, DEMO_PHONES.customer));
    const inv = await issueInvoice(null, { customerId: cu.id, buyerName: "Walk-in customer", lines: [{ description: "Sofa cleaning", quantity: 1, unitCents: 350000 }] });
    expect(inv.etimsStatus).toBe("pending");
    await expect(recordManual(null, inv.id, { sdcId: "", rcptNo: 0, signature: "" })).rejects.toThrow(/CU serial number/);
    await recordManual(null, inv.id, { sdcId: "kracu0200000002", rcptNo: 55, signature: "abc123", internalData: "XYZ" });
    const [r] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, inv.id));
    expect(r).toMatchObject({ etimsStatus: "submitted", etimsSource: "manual", etimsSdcId: "KRACU0200000002", etimsRcptNo: 55, etimsSignature: "ABC123", etimsRef: "KRACU0200000002/55" });
  });
});
