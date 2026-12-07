import { TAX_ORDER, TAX_TYPES, type TaxType } from "./etims";

/** How an invoice and its lines are presented (web page, PDF and email agree). */

type Inv = { kind: string; vatRegistered: boolean; taxInclusive: boolean };
type Line = { quantity: number; unitCents: number; taxType: string; grossCents: number | null; taxCents: number };

/** KRA: VAT-registered sellers issue a "Tax invoice"; credit notes reverse an invoice. */
export const invoiceTitle = (inv: Inv) => (inv.kind === "credit_note" ? "Credit note" : inv.vatRegistered ? "Tax invoice" : "Invoice");

/** The line amount shown: including VAT when the prices include it, before VAT when it is added on top. */
export const shownLineCents = (inv: Inv, l: Line) => (inv.taxInclusive ? l.grossCents ?? l.quantity * l.unitCents : l.quantity * l.unitCents);
export const shownUnitCents = (inv: Inv, l: Line & { grossUnitCents?: number | null }) => (inv.taxInclusive ? l.grossUnitCents ?? l.unitCents : l.unitCents);

/** The VAT summary by eTIMS band, as KRA prints it (only bands that are used). */
export function taxSummary(lines: Line[]) {
  return TAX_ORDER.map((t) => {
    const ls = lines.filter((l) => l.taxType === t);
    const taxable = ls.reduce((s, l) => s + (l.grossCents ?? l.quantity * l.unitCents), 0);
    const tax = ls.reduce((s, l) => s + l.taxCents, 0);
    return { type: t as TaxType, label: TAX_TYPES[t].label, rate: TAX_TYPES[t].rate, taxable, tax, net: taxable - tax, used: ls.length > 0 };
  }).filter((r) => r.used);
}
