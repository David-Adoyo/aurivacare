import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { getBusiness } from "@/server/business";
import { documentViewer, logDocument, staffCan } from "@/server/documents";
import { DocPage, DocSheet } from "@/components/docs/DocShell";
import { formatDate, formatKES } from "@/lib/format";

export const metadata: Metadata = { title: "Receipt", robots: { index: false } };

/** Receipt for one confirmed payment (id = payment id). Emailed automatically when the payment lands. */
export default async function ReceiptDocument({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await documentViewer(`/documents/receipt/${id}`);
  const db = await getDb();
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.id, id));
  if (!p || p.status !== "paid") notFound();
  const [inv] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, p.invoiceId));
  const staff = staffCan(u, "invoices");
  if (!inv || (!staff && inv.customerId !== u.id)) notFound();
  await logDocument(u, "receipt", p.id);
  const [lines, [booking], b] = await Promise.all([
    db.select().from(schema.invoiceLines).where(eq(schema.invoiceLines.invoiceId, inv.id)),
    inv.bookingId ? db.select().from(schema.bookings).where(eq(schema.bookings.id, inv.bookingId)) : Promise.resolve([]),
    getBusiness(),
  ]);
  const balance = Math.max(inv.totalCents - inv.paidCents, 0);
  const back = staff ? { href: "/admin/invoices", label: "Back to invoices" } : { href: `/account/invoices/${inv.id}`, label: "Back to invoice" };
  const ref = p.receiptNumber ?? `Receipt for ${inv.number}`;
  return (
    <DocPage tax b={b} back={back} title={`${ref} AUVIRA receipt`} note={<a href={`/api/documents/receipt/${p.id}`} className="text-sm font-semibold underline underline-offset-4">Download the PDF</a>}>
      <DocSheet b={b} tradingName docLabel="Receipt" reference={ref}>
        <p className="absolute right-[16mm] top-[40mm] rotate-[-8deg] rounded-[6px] border-[2.5px] border-[#6f7a0f] px-3 py-1 text-[13pt] font-extrabold uppercase tracking-[0.18em] text-[#6f7a0f]">Paid</p>
        <div className="grid grid-cols-[1.3fr_1fr] gap-[10mm]">
          <div>
            <p className="label text-[7.5pt] text-ink-soft">Received from</p>
            <p className="mt-1.5 text-[11pt] font-bold">{inv.buyerName}</p>
            {inv.buyerKraPin && <p className="text-ink-soft">KRA PIN {inv.buyerKraPin}</p>}
            {booking && <p className="text-ink-soft">{booking.area}, Nairobi</p>}
          </div>
          <dl className="grid h-fit grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-[10px] bg-mist p-[5mm] text-[9pt]">
            <dt className="text-ink-soft">Receipt no.</dt><dd className="text-right font-semibold">{p.receiptNumber ?? "—"}</dd>
            <dt className="text-ink-soft">Date paid</dt><dd className="text-right">{formatDate(p.confirmedAt ?? p.createdAt, true)}</dd>
            <dt className="text-ink-soft">Method</dt><dd className="text-right">M-Pesa</dd>
            <dt className="text-ink-soft">M-Pesa code</dt><dd className="text-right font-semibold">{p.receipt ?? "—"}</dd>
            <dt className="text-ink-soft">For invoice</dt><dd className="text-right">{inv.number}</dd>
            {booking && <><dt className="text-ink-soft">Booking</dt><dd className="text-right">{booking.ref}</dd></>}
          </dl>
        </div>

        <div className="mt-[8mm] flex items-center justify-between rounded-[10px] bg-navy px-[6mm] py-[5mm] text-white">
          <div>
            <p className="label text-[7.5pt] text-lime">Amount received</p>
            <p className="mt-1 text-[22pt] font-extrabold leading-none">{formatKES(p.amountCents)}</p>
          </div>
          <div className="text-right">
            <p className="text-[9pt] text-white/80">{balance > 0 ? "Balance still due" : "Invoice fully paid"}</p>
            <p className="text-[14pt] font-extrabold text-lime">{formatKES(balance)}</p>
          </div>
        </div>

        <p className="label mt-[8mm] text-[7.5pt] text-ink-soft">Invoice {inv.number}</p>
        <table className="mt-1.5 w-full text-[9.5pt]">
          <tbody>
            {lines.map((l) => (
              <tr key={l.id} className="border-b border-line align-top">
                <td className="py-2">{l.description}{l.quantity > 1 ? ` × ${l.quantity}` : ""}</td>
                <td className="whitespace-nowrap py-2 text-right font-semibold">{formatKES(l.quantity * l.unitCents)}</td>
              </tr>
            ))}
            <tr><td className="py-2 font-semibold">Invoice total</td><td className="py-2 text-right font-semibold">{formatKES(inv.totalCents)}</td></tr>
            <tr><td className="py-1 text-ink-soft">Paid to date</td><td className="py-1 text-right">{formatKES(inv.paidCents)}</td></tr>
          </tbody>
        </table>
        <p className="mt-[8mm] text-[9pt] text-ink-soft">Thank you for your payment.</p>
      </DocSheet>
    </DocPage>
  );
}
