import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { getBusiness } from "@/server/business";
import { documentViewer, logDocument, staffCan } from "@/server/documents";
import { lineCents } from "@/server/services/commerce";
import { DocPage, DocSheet, Signature } from "@/components/docs/DocShell";
import { formatDate, formatKES } from "@/lib/format";

export const metadata: Metadata = { title: "Quotation", robots: { index: false } };

const qtyText = (q: number) => (Number.isInteger(q) ? String(q) : q.toLocaleString("en-KE", { maximumFractionDigits: 2 }));

export default async function QuotationDocument({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await documentViewer(`/documents/quotation/${id}`);
  const db = await getDb();
  const [row] = await db.select({ quote: schema.quotes, qr: schema.quoteRequests }).from(schema.quotes).innerJoin(schema.quoteRequests, eq(schema.quoteRequests.id, schema.quotes.quoteRequestId)).where(eq(schema.quotes.id, id));
  if (!row) notFound();
  const { quote, qr } = row;
  const staff = staffCan(u, "quotes");
  if (!staff && qr.customerId !== u.id) notFound();
  await logDocument(u, "quotation", quote.id);
  const [lines, b] = await Promise.all([db.select().from(schema.quoteLines).where(eq(schema.quoteLines.quoteId, quote.id)).orderBy(asc(schema.quoteLines.position)), getBusiness()]);
  const items = lines.length
    ? lines.map((l) => ({ description: l.description, quantity: l.quantity, unit: l.unit, unitCents: l.unitCents, amount: lineCents(l) }))
    : [{ description: quote.scope, quantity: 1, unit: "job", unitCents: quote.amountCents - quote.vatCents, amount: quote.amountCents - quote.vatCents }];
  const subtotal = quote.subtotalCents ?? quote.amountCents - quote.vatCents;
  const terms = (b.str("QUOTE_TERMS") ?? "").split("\n").map((t) => t.trim()).filter(Boolean);
  const cancellation = b.str("CANCELLATION_POLICY");
  const number = quote.number ?? `Quote for ${qr.ref}`;
  const stamp = { accepted: "Accepted", declined: "Declined", expired: "Expired" }[quote.status as "accepted" | "declined" | "expired"];
  const back = staff ? { href: `/admin/quotes/${qr.id}`, label: "Back to quote request" } : { href: `/account/quotes/${qr.id}`, label: "Back to your quote" };
  return (
    <DocPage b={b} back={back} title={`${number} AUVIRA CARE quotation`}>
      <DocSheet b={b} docLabel="Quotation" reference={quote.number ?? undefined}>
        {stamp && (
          <p className={`absolute right-[16mm] top-[40mm] rotate-[-8deg] rounded-[6px] border-[2.5px] px-3 py-1 text-[13pt] font-extrabold uppercase tracking-[0.18em] ${quote.status === "accepted" ? "border-[#6f7a0f] text-[#6f7a0f]" : "border-ink-soft/60 text-ink-soft/70"}`}>
            {stamp}
          </p>
        )}
        <div className="grid grid-cols-[1.3fr_1fr] gap-[10mm]">
          <div>
            <p className="label text-[7.5pt] text-ink-soft">Prepared for</p>
            <p className="mt-1.5 text-[11pt] font-bold">{qr.organisation ?? qr.contactName}</p>
            {qr.organisation && <p>Attn: {qr.contactName}</p>}
            <p>{qr.siteAddress}</p>
            <p>{qr.area}, Nairobi</p>
            <p className="text-ink-soft">{[qr.contactPhone, qr.contactEmail].filter(Boolean).join(" · ")}</p>
            {qr.buyerKraPin && <p className="text-ink-soft">KRA PIN {qr.buyerKraPin}</p>}
          </div>
          <dl className="grid h-fit grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-[10px] bg-mist p-[5mm] text-[9pt]">
            <dt className="text-ink-soft">Quotation no.</dt><dd className="text-right font-semibold">{quote.number ?? "—"}</dd>
            <dt className="text-ink-soft">Date</dt><dd className="text-right">{formatDate(quote.createdAt)}</dd>
            <dt className="text-ink-soft">Valid until</dt><dd className="text-right font-semibold">{formatDate(quote.validUntil)}</dd>
            <dt className="text-ink-soft">Your reference</dt><dd className="text-right">{qr.ref}</dd>
          </dl>
        </div>

        <div className="mt-[6mm]">
          <p className="label text-[7.5pt] text-ink-soft">Project</p>
          <p className="mt-1 text-[12pt] font-bold">{qr.projectType}</p>
          <p className="mt-1 whitespace-pre-line">{quote.scope}</p>
        </div>

        <table className="mt-[5mm] w-full text-[9.5pt]">
          <thead>
            <tr className="bg-navy text-left text-[8pt] uppercase tracking-[0.08em] text-white">
              <th className="w-[8mm] px-2 py-2 font-semibold">#</th>
              <th className="px-2 py-2 font-semibold">Description</th>
              <th className="px-2 py-2 text-right font-semibold">Qty</th>
              <th className="px-2 py-2 font-semibold">Unit</th>
              <th className="px-2 py-2 text-right font-semibold">Unit price</th>
              <th className="px-2 py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((l, i) => (
              <tr key={i} className="border-b border-line align-top">
                <td className="px-2 py-2 text-ink-soft">{i + 1}</td>
                <td className="px-2 py-2">{l.description}</td>
                <td className="px-2 py-2 text-right">{qtyText(l.quantity)}</td>
                <td className="px-2 py-2 text-ink-soft">{l.unit ?? ""}</td>
                <td className="whitespace-nowrap px-2 py-2 text-right">{formatKES(l.unitCents)}</td>
                <td className="whitespace-nowrap px-2 py-2 text-right font-semibold">{formatKES(l.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-[4mm] flex justify-end break-inside-avoid">
          <dl className="grid w-[78mm] grid-cols-2 gap-y-1 text-[9.5pt]">
            <dt className="text-ink-soft">Subtotal</dt><dd className="text-right">{formatKES(subtotal)}</dd>
            <dt className="text-ink-soft">VAT</dt><dd className="text-right">{quote.vatCents ? formatKES(quote.vatCents) : "Not charged"}</dd>
            <dt className="col-span-2 mt-1.5 flex items-center justify-between rounded-[8px] bg-navy px-3 py-2 text-white">
              <span className="font-semibold">Total</span>
              <span className="text-[13pt] font-extrabold text-lime">{formatKES(quote.amountCents)}</span>
            </dt>
            {quote.depositCents ? (
              <>
                <dt className="mt-1 text-ink-soft">Deposit on acceptance</dt><dd className="mt-1 text-right font-semibold">{formatKES(quote.depositCents)}</dd>
                <dt className="text-ink-soft">Balance on completion</dt><dd className="text-right">{formatKES(quote.amountCents - quote.depositCents)}</dd>
              </>
            ) : null}
          </dl>
        </div>

        <div className="mt-[5mm] grid gap-[4mm] text-[9pt]">
          {quote.exclusions && <Block title="Not included">{quote.exclusions}</Block>}
          {quote.paymentTerms && <Block title="Payment terms">{quote.paymentTerms}</Block>}
          {quote.notes && <Block title="Notes">{quote.notes}</Block>}
          {(terms.length > 0 || cancellation) && (
            <div className="break-inside-avoid">
              <p className="label text-[7.5pt] text-ink-soft">Terms and conditions</p>
              <ol className="mt-1.5 list-decimal space-y-0.5 pl-4 text-ink-soft">
                {terms.map((t) => <li key={t}>{t}</li>)}
                {cancellation && <li>Cancellation: {cancellation}</li>}
                <li>This quotation is valid until {formatDate(quote.validUntil)}.</li>
              </ol>
            </div>
          )}
        </div>

        <Signature
          b={b}
          right={
            <div>
              <p className="text-ink-soft">Accepted by the client</p>
              <div className="mt-[11mm] border-b border-ink/60" />
              <p className="mt-1.5 grid grid-cols-2 gap-4 text-ink-soft"><span>Name and signature</span><span>Date</span></p>
              <p className="mt-2 text-[8pt] text-ink-soft">Or accept online in your AUVIRA CARE account.</p>
            </div>
          }
        />
      </DocSheet>
    </DocPage>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="break-inside-avoid">
      <p className="label text-[7.5pt] text-ink-soft">{title}</p>
      <p className="mt-1 whitespace-pre-line">{children}</p>
    </div>
  );
}
