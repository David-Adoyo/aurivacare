/**
 * KRA eTIMS tax rules and payloads (pure, no database), so the maths can be tested.
 *
 * eTIMS works in VAT-inclusive amounts: each line's taxable amount includes the
 * tax, and the tax is taxable × rate / (100 + rate). We store whole cents and
 * round tax per line, so the invoice, the PDF and what KRA receives always agree.
 */

export type TaxType = "A" | "B" | "C" | "D" | "E";

/** KRA eTIMS tax bands. */
export const TAX_TYPES: Record<TaxType, { rate: number; label: string; short: string }> = {
  A: { rate: 0, label: "Exempt", short: "A-EX" },
  B: { rate: 16, label: "VAT 16%", short: "B-16%" },
  C: { rate: 0, label: "Zero-rated", short: "C-0%" },
  D: { rate: 0, label: "Non-VAT", short: "D-NV" },
  E: { rate: 8, label: "VAT 8%", short: "E-8%" },
};
export const TAX_ORDER: TaxType[] = ["A", "B", "C", "D", "E"];

/**
 * Code tables from the KRA OSCU specification. Kept together so they can be
 * checked against the sandbox in one place.
 */
export const ETIMS_CODES = {
  itemTypeService: "3", // itemTyCd: 1 raw material, 2 finished product, 3 service
  originCountry: "KE",
  packagingUnit: "NT", // pkgUnitCd: net (no packaging)
  quantityUnit: "U", // qtyUnitCd: pieces / items
  salesTypeNormal: "N", // salesTyCd
  receiptSale: "S", // rcptTyCd: sale
  receiptCreditNote: "R", // rcptTyCd: credit note (refund)
  salesApproved: "02", // salesSttsCd
  payment: { credit: "02", mobileMoney: "06" }, // pmtTyCd
  refundReasons: { "06": "Refund", "07": "Wrong customer PIN", "08": "Wrong customer name", "09": "Wrong amount or price", "13": "Other" } as Record<string, string>,
  ok: "000",
} as const;

export const ETIMS_API = {
  sandbox: "https://etims-api-sbx.kra.go.ke/etims-api",
  production: "https://etims-api.kra.go.ke/etims-api",
};
const VERIFY = {
  sandbox: "https://etims-sbx.kra.go.ke/common/link/etims/receipt/indexEtimsReceiptData?Data=",
  production: "https://etims.kra.go.ke/common/link/etims/receipt/indexEtimsReceiptData?Data=",
};

/** The KRA page a customer reaches by scanning the invoice QR code. */
export const verifyUrl = (env: "sandbox" | "production", tin: string, branchId: string, signature: string) => `${VERIFY[env]}${tin}${branchId}${signature}`;

/** Item code: country, item type, packaging unit, quantity unit, 7-digit sequence. */
export const itemCode = (seq: number) => `${ETIMS_CODES.originCountry}${ETIMS_CODES.itemTypeService}${ETIMS_CODES.packagingUnit}${ETIMS_CODES.quantityUnit}${String(seq).padStart(7, "0")}`;

/* ───────────── Tax maths ───────────── */

export type LineInput = { description: string; quantity: number; unitCents: number };
export type TaxedLine = LineInput & {
  taxType: TaxType;
  /** Unit price including tax: what eTIMS calls the price. */
  grossUnitCents: number;
  grossCents: number;
  taxCents: number;
  netCents: number;
};
export type TaxTotals = {
  bands: Record<TaxType, { taxable: number; tax: number }>;
  net: number;
  tax: number;
  total: number;
};

/** The band for a seller: VAT-registered businesses charge 16% (B); everyone else issues Non-VAT (D). */
export const defaultTaxType = (vatRegistered: boolean): TaxType => (vatRegistered ? "B" : "D");

/**
 * Taxes one line. `inclusive`: the agreed price already includes VAT (booking prices
 * shown to customers); otherwise VAT is added on top (quotations show "+ VAT").
 */
export function taxLine(l: LineInput, taxType: TaxType, inclusive: boolean): TaxedLine {
  if (!Number.isInteger(l.quantity) || l.quantity <= 0) throw new Error("Quantity must be a whole number above zero.");
  if (!Number.isInteger(l.unitCents) || l.unitCents < 0) throw new Error("Unit price must be whole cents.");
  const rate = TAX_TYPES[taxType].rate;
  const grossUnitCents = inclusive ? l.unitCents : Math.round((l.unitCents * (100 + rate)) / 100);
  const grossCents = grossUnitCents * l.quantity;
  const taxCents = inclusive ? Math.round((grossCents * rate) / (100 + rate)) : grossCents - l.unitCents * l.quantity;
  return { ...l, taxType, grossUnitCents, grossCents, taxCents, netCents: grossCents - taxCents };
}

export function taxTotals(lines: TaxedLine[]): TaxTotals {
  const bands = Object.fromEntries(TAX_ORDER.map((t) => [t, { taxable: 0, tax: 0 }])) as TaxTotals["bands"];
  for (const l of lines) {
    bands[l.taxType].taxable += l.grossCents;
    bands[l.taxType].tax += l.taxCents;
  }
  const total = lines.reduce((s, l) => s + l.grossCents, 0);
  const tax = lines.reduce((s, l) => s + l.taxCents, 0);
  return { bands, net: total - tax, tax, total };
}

/* ───────────── OSCU payloads ───────────── */

const kes = (cents: number) => Math.round(cents) / 100;
/** yyyyMMddHHmmss in Nairobi time. */
export function etimsDateTime(d: Date): string {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return `${g("year")}${g("month")}${g("day")}${g("hour")}${g("minute")}${g("second")}`;
}

export type SaleInput = {
  invoiceNo: number; // sequential eTIMS invoice number for this branch
  ourNumber: string; // AUV-INV-…, sent as the trader's invoice number
  originalInvoiceNo?: number | null; // credit notes: the eTIMS number of the invoice being reversed
  refundReason?: string | null;
  buyerPin?: string | null;
  buyerName: string;
  buyerPhone?: string | null;
  issuedAt: Date;
  paidInFull: boolean;
  lines: (TaxedLine & { itemCode: string; itemClassCode: string })[];
  user: { id: string; name: string };
  trader: { name: string; address?: string | null };
};

/** Body for POST /saveTrnsSalesOsdc. */
export function salePayload(s: SaleInput) {
  const t = taxTotals(s.lines);
  const credit = s.originalInvoiceNo != null;
  const band = (k: "taxbl" | "taxRt" | "taxAmt") =>
    Object.fromEntries(TAX_ORDER.map((tt) => [`${k}${k === "taxbl" ? "Amt" : ""}${tt}`, k === "taxRt" ? TAX_TYPES[tt].rate : kes(k === "taxbl" ? t.bands[tt].taxable : t.bands[tt].tax)]));
  const when = etimsDateTime(s.issuedAt);
  return {
    trdInvcNo: s.ourNumber,
    invcNo: s.invoiceNo,
    orgInvcNo: s.originalInvoiceNo ?? 0,
    custTin: s.buyerPin || null,
    custNm: s.buyerName.slice(0, 60),
    salesTyCd: ETIMS_CODES.salesTypeNormal,
    rcptTyCd: credit ? ETIMS_CODES.receiptCreditNote : ETIMS_CODES.receiptSale,
    pmtTyCd: s.paidInFull ? ETIMS_CODES.payment.mobileMoney : ETIMS_CODES.payment.credit,
    salesSttsCd: ETIMS_CODES.salesApproved,
    cfmDt: when,
    salesDt: when.slice(0, 8),
    stockRlsDt: null,
    cnclReqDt: null,
    cnclDt: null,
    rfdDt: credit ? when : null,
    rfdRsnCd: credit ? (s.refundReason ?? "06") : null,
    totItemCnt: s.lines.length,
    ...band("taxbl"),
    ...band("taxRt"),
    ...band("taxAmt"),
    totTaxblAmt: kes(t.total),
    totTaxAmt: kes(t.tax),
    totAmt: kes(t.total),
    prchrAcptcYn: "N",
    remark: null,
    regrId: s.user.id.slice(0, 20),
    regrNm: s.user.name.slice(0, 60),
    modrId: s.user.id.slice(0, 20),
    modrNm: s.user.name.slice(0, 60),
    receipt: {
      custTin: s.buyerPin || null,
      custMblNo: s.buyerPhone ?? null,
      rptNo: null,
      trdeNm: s.trader.name,
      adrs: s.trader.address ?? null,
      topMsg: s.trader.name,
      btmMsg: "Thank you for choosing AUVIRA",
      prchrAcptcYn: "N",
    },
    itemList: s.lines.map((l, i) => ({
      itemSeq: i + 1,
      itemCd: l.itemCode,
      itemClsCd: l.itemClassCode,
      itemNm: l.description.slice(0, 200),
      bcd: null,
      pkgUnitCd: ETIMS_CODES.packagingUnit,
      pkg: l.quantity,
      qtyUnitCd: ETIMS_CODES.quantityUnit,
      qty: l.quantity,
      prc: kes(l.grossUnitCents),
      splyAmt: kes(l.grossCents),
      dcRt: 0,
      dcAmt: 0,
      isrccCd: null,
      isrccNm: null,
      isrcRt: null,
      isrcAmt: null,
      taxTyCd: l.taxType,
      taxblAmt: kes(l.grossCents),
      taxAmt: kes(l.taxCents),
      totAmt: kes(l.grossCents),
    })),
  };
}

/** Body for POST /saveItem: a service registered once before it is sold. */
export function itemPayload(i: { itemCode: string; itemClassCode: string; name: string; taxType: TaxType; priceCents: number; user: { id: string; name: string } }) {
  return {
    itemCd: i.itemCode,
    itemClsCd: i.itemClassCode,
    itemTyCd: ETIMS_CODES.itemTypeService,
    itemNm: i.name.slice(0, 200),
    itemStdNm: null,
    orgnNatCd: ETIMS_CODES.originCountry,
    pkgUnitCd: ETIMS_CODES.packagingUnit,
    qtyUnitCd: ETIMS_CODES.quantityUnit,
    taxTyCd: i.taxType,
    btchNo: null,
    bcd: null,
    dftPrc: kes(i.priceCents),
    grpPrcL1: null, grpPrcL2: null, grpPrcL3: null, grpPrcL4: null, grpPrcL5: null,
    addInfo: null,
    sftyQty: null,
    isrcAplcbYn: "N",
    useYn: "Y",
    regrId: i.user.id.slice(0, 20),
    regrNm: i.user.name.slice(0, 60),
    modrId: i.user.id.slice(0, 20),
    modrNm: i.user.name.slice(0, 60),
  };
}

/** A KRA PIN: letter, nine digits, letter (e.g. P051234567X). */
export const isKraPin = (s: string | null | undefined) => !!s && /^[AP]\d{9}[A-Z]$/.test(s.trim().toUpperCase());
