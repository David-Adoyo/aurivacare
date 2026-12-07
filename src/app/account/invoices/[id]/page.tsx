import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { requireRole } from "@/server/auth/session";
import { Card, CardTitle, PageHead, Status } from "@/components/app/ui";
import { PaymentPanel } from "./PaymentPanel";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { customerEmailCopy } from "@/server/actions/billing";
import { shownLineCents } from "@/lib/invoice-view";
import { formatDate, formatKES, maskPhone } from "@/lib/format";
import { T } from "@/components/ui/T";
import { getBusiness } from "@/server/business";
import { Wordmark } from "@/components/ui/Wordmark";

export const metadata: Metadata = { title: "Invoice", robots: { index: false } };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireRole("customer", "/account");
  const { id } = await params;
  const db = await getDb();
  const b = await getBusiness();
  const [inv] = await db.select().from(schema.invoices).where(and(eq(schema.invoices.id, id), eq(schema.invoices.customerId, u.id)));
  if (!inv) notFound();
  const [lines, payments, [booking]] = await Promise.all([
    db.select().from(schema.invoiceLines).where(eq(schema.invoiceLines.invoiceId, inv.id)),
    db.select().from(schema.payments).where(eq(schema.payments.invoiceId, inv.id)).orderBy(desc(schema.payments.createdAt)),
    inv.bookingId ? db.select().from(schema.bookings).where(eq(schema.bookings.id, inv.bookingId)) : Promise.resolve([]),
  ]);
  const outstanding = inv.totalCents - inv.paidCents;
  const pending = payments.find((p) => p.status === "pending");
  const depositDue = booking?.depositCents && inv.paidCents === 0 ? Math.min(booking.depositCents, outstanding) : null;
  return (
    <>
      <PageHead eyebrow="Invoice" title={inv.number} actions={<><a href={`/api/documents/invoice/${inv.id}`} className="btn btn-ghost !min-h-11 text-sm">Download PDF</a><Link href={`/documents/invoice/${inv.id}`} target="_blank" className="btn btn-ghost !min-h-11 text-sm">Print view</Link><Status s={inv.status} /></>} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card as="article" className="print:ring-0">
          <div className="flex flex-wrap items-start justify-between gap-6 border-b border-line pb-6">
            <div className="text-[1.3rem]"><Wordmark /></div>
            <div className="text-right text-sm">
              <p className="font-semibold">AUVIRA</p>
              {b.str("LEGAL_ENTITY") && <p className="text-xs italic text-ink-soft">AUVIRA is a trading name of {b.str("LEGAL_ENTITY")}</p>}
              <p className="text-ink-soft">KRA PIN <T k="KRA_PIN" /></p>
              <p className="text-ink-soft"><T k="SUPPORT_EMAIL" /></p>
            </div>
          </div>
          <div className="grid gap-6 py-6 text-sm sm:grid-cols-3">
            <div>
              <p className="text-ink-soft">Billed to</p>
              <p className="font-semibold">{inv.buyerName}</p>
              {inv.buyerKraPin && <p className="text-ink-soft">KRA PIN {inv.buyerKraPin}</p>}
            </div>
            <div>
              <p className="text-ink-soft">Issued</p>
              <p className="font-semibold">{formatDate(inv.issuedAt)}</p>
            </div>
            <div>
              <p className="text-ink-soft">KRA eTIMS (CU invoice no.)</p>
              <p className="font-semibold">{inv.etimsRcptNo ? `${inv.etimsSdcId ?? ""}/${inv.etimsRcptNo}` : "Being registered with KRA"}</p>
            </div>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft">
                <th className="py-2 font-semibold">Description</th>
                <th className="py-2 text-right font-semibold">Qty</th>
                <th className="py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.id} className="border-b border-line/60">
                  <td className="py-3">{l.description}</td>
                  <td className="py-3 text-right">{l.quantity}</td>
                  <td className="py-3 text-right">{formatKES(shownLineCents(inv, l))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="ml-auto mt-4 grid max-w-xs grid-cols-2 gap-y-1.5 text-sm">
            <dt className="text-ink-soft">Net amount</dt><dd className="text-right">{formatKES(inv.subtotalCents)}</dd>
            <dt className="text-ink-soft">VAT</dt><dd className="text-right">{inv.vatCents ? formatKES(inv.vatCents) : "Not charged"}</dd>
            <dt className="font-bold">Total</dt><dd className="text-right font-bold">{formatKES(inv.totalCents)}</dd>
            {inv.kind === "invoice" && (
              <>
                <dt className="text-ink-soft">Paid</dt><dd className="text-right">{formatKES(inv.paidCents)}</dd>
                <dt className="font-bold">Balance</dt><dd className="text-right font-bold">{formatKES(outstanding)}</dd>
              </>
            )}
          </dl>
        </Card>
        <div className="grid h-fit gap-6 print:hidden">
          {inv.kind === "invoice" && outstanding > 0 && inv.status !== "void" && (
            <Card>
              <CardTitle>Pay with M-Pesa</CardTitle>
              <PaymentPanel
                invoiceId={inv.id}
                phone={u.phone ?? ""}
                sandbox={process.env.APP_ENV !== "production"}
                deposit={depositDue ? formatKES(depositDue) : null}
                outstanding={formatKES(outstanding)}
                pending={pending ? { id: pending.id, amount: formatKES(pending.amountCents), phone: maskPhone(pending.phone), simulated: pending.provider === "mpesa_simulator" } : null}
              />
            </Card>
          )}
          {inv.kind === "invoice" && outstanding <= 0 && (
            <div role="status" className="rounded-[20px] bg-lime p-6">
              <p className="display text-[1.6rem]">Paid in full. Thank you.</p>
            </div>
          )}
          <Card>
            <CardTitle>By email</CardTitle>
            <p className="text-sm text-ink-soft">
              {inv.emailedAt ? <>We emailed this invoice to {inv.emailedTo} on {formatDate(inv.emailedAt, true)}.</> : <>We email your invoice as soon as it is issued, and a receipt for every payment.</>}
            </p>
            <ActionForm action={customerEmailCopy} className="mt-3 grid gap-2">
              <input type="hidden" name="invoiceId" value={inv.id} />
              <SubmitButton className="btn btn-ghost !min-h-11 text-sm" pendingLabel="Sending…">Email me a copy</SubmitButton>
            </ActionForm>
          </Card>
          <Card>
            <CardTitle>Payments</CardTitle>
            {payments.length ? (
              <ul className="grid gap-3 text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3">
                    <span>
                      <span className="font-semibold">{formatKES(p.amountCents)}</span> · {formatDate(p.createdAt, true)}
                      {p.receipt && <span className="block text-xs text-ink-soft">M-Pesa {p.receipt}</span>}
                      {p.status === "paid" && (
                        <span className="mt-1 flex flex-wrap gap-x-3 text-xs font-semibold">
                          <Link href={`/documents/receipt/${p.id}`} target="_blank" className="underline underline-offset-4">Receipt {p.receiptNumber ?? ""}</Link>
                          <a href={`/api/documents/receipt/${p.id}`} className="underline underline-offset-4">PDF</a>
                        </span>
                      )}
                      {p.failureReason && <span className="block text-xs text-ink-soft">{p.failureReason}</span>}
                    </span>
                    <Status s={p.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">No payments yet.</p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
