"use client";

import { useState } from "react";
import { Input, Textarea } from "./fields";
import { SubmitButton } from "./ActionForm";

type Row = { key: number; description: string; quantity: string; unit: string; price: string };

const kes = (c: number) => `KES ${(c / 100).toLocaleString("en-KE", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
const toCents = (v: string) => Math.round(Number(v.replace(/[^\d.]/g, "") || 0) * 100);
const qty = (v: string) => Number(v.replace(/[^\d.]/g, "") || 0);

/** Itemised quotation form: rows post as line_* fields; totals are recomputed on the server. */
export function QuoteBuilder({ vatRate, validUntil, firstLine, paymentTerms, depositPercent = 0 }: { vatRate: number; validUntil: string; firstLine?: string; paymentTerms?: string; depositPercent?: number }) {
  const [rows, setRows] = useState<Row[]>([{ key: 1, description: firstLine ?? "", quantity: "1", unit: "job", price: "" }]);
  const [next, setNext] = useState(2);
  const set = (key: number, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const subtotal = rows.reduce((s, r) => s + Math.round(qty(r.quantity) * toCents(r.price)), 0);
  const vat = Math.round(subtotal * vatRate);
  const cell = "w-full rounded-[10px] border border-line bg-paper px-3 py-2.5 text-sm hover:border-ink/30 focus:border-navy";
  return (
    <div className="grid gap-4">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Line items</legend>
        <div className="grid gap-3">
          {rows.map((r, i) => (
            <div key={r.key} className="grid gap-2 rounded-[14px] bg-mist p-3">
              <label className="sr-only" htmlFor={`d${r.key}`}>Line {i + 1} description</label>
              <input id={`d${r.key}`} name="line_desc" value={r.description} onChange={(e) => set(r.key, { description: e.target.value })} placeholder="Description, e.g. Deep clean of 3-bedroom apartment" className={cell} required />
              <div className="grid grid-cols-[1fr_1fr_1.4fr_auto] items-center gap-2">
                <input aria-label={`Line ${i + 1} quantity`} name="line_qty" value={r.quantity} onChange={(e) => set(r.key, { quantity: e.target.value })} inputMode="decimal" placeholder="Qty" className={cell} />
                <input aria-label={`Line ${i + 1} unit`} name="line_unit" value={r.unit} onChange={(e) => set(r.key, { unit: e.target.value })} placeholder="Unit" className={cell} />
                <input aria-label={`Line ${i + 1} unit price in KES`} name="line_price" value={r.price} onChange={(e) => set(r.key, { price: e.target.value })} inputMode="decimal" placeholder="Unit price (KES)" className={cell} />
                <button type="button" onClick={() => setRows((x) => (x.length > 1 ? x.filter((y) => y.key !== r.key) : x))} disabled={rows.length === 1} aria-label={`Remove line ${i + 1}`} className="grid h-10 w-10 place-items-center rounded-full text-lg text-ink-soft hover:bg-paper disabled:opacity-30">×</button>
              </div>
              <p className="text-right text-xs text-ink-soft">{kes(Math.round(qty(r.quantity) * toCents(r.price)))}</p>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => { setRows((x) => [...x, { key: next, description: "", quantity: "1", unit: "", price: "" }]); setNext(next + 1); }} className="mt-3 text-sm font-semibold underline underline-offset-4">
          + Add line
        </button>
      </fieldset>
      <dl className="grid grid-cols-2 gap-y-1 rounded-[14px] bg-navy p-4 text-sm text-paper">
        <dt className="text-paper/70">Subtotal</dt><dd className="text-right">{kes(subtotal)}</dd>
        <dt className="text-paper/70">VAT{vatRate ? ` (${Math.round(vatRate * 100)}%)` : ""}</dt><dd className="text-right">{vatRate ? kes(vat) : "Not charged"}</dd>
        <dt className="font-bold">Total</dt><dd className="text-right text-lg font-bold text-lime">{kes(subtotal + vat)}</dd>
      </dl>
      <div className="grid grid-cols-2 gap-4">
        <Input
          name="deposit"
          label="Deposit (KES)"
          inputMode="decimal"
          note={depositPercent ? `blank = ${depositPercent}%` : "optional"}
          hint={depositPercent ? `Leave blank for the standard ${depositPercent}% deposit${subtotal ? ` (${kes(Math.min(subtotal + vat, Math.ceil(((subtotal + vat) * depositPercent) / 10000) * 100))})` : ""}. Enter 0 for no deposit.` : undefined}
        />
        <Input name="validUntil" type="date" label="Valid until" defaultValue={validUntil} required />
      </div>
      <Textarea name="scope" label="Scope of work" rows={3} required hint="What the team will do. Printed on the quotation." />
      <Textarea name="exclusions" label="Not included" rows={2} />
      <Textarea name="paymentTerms" label="Payment terms" rows={2} defaultValue={paymentTerms} />
      <Textarea name="notes" label="Notes to the client" rows={2} />
      <SubmitButton className="btn btn-lime">Send quotation</SubmitButton>
    </div>
  );
}
