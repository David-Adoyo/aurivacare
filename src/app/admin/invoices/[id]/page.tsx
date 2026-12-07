import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, DL, PageHead, Status, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select } from "@/components/app/fields";
import { EtimsPill } from "@/components/app/EtimsPill";
import { adminCreditNote, adminEmailBilling, adminEtimsRecord, adminEtimsSend } from "@/server/actions/billing";
import { etimsReadiness } from "@/server/services/etims";
import { formatDate, formatKES } from "@/lib/format";
import { ETIMS_CODES, TAX_TYPES, type TaxType } from "@/lib/etims";

export const metadata: Metadata = { title: "Invoice · Admin", robots: { index: false } };

export default async function AdminInvoice({ params }: { params: Promise<{ id: string }> }) {
  const u = await guard("invoices");
  if (!u) return <Forbidden />;
  const { id } = await params;
  const db = await getDb();
  const [inv] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, id));
  if (!inv) notFound();
  const [lines, ready, credits, [original]] = await Promise.all([
    db.select().from(schema.invoiceLines).where(eq(schema.invoiceLines.invoiceId, inv.id)).orderBy(asc(schema.invoiceLines.id)),
    etimsReadiness(),
    db.select().from(schema.invoices).where(eq(schema.invoices.originalInvoiceId, inv.id)),
    inv.originalInvoiceId ? db.select().from(schema.invoices).where(eq(schema.invoices.id, inv.originalInvoiceId)) : Promise.resolve([]),
  ]);
  const write = can(u.roles, "invoices", "write");
  const credit = inv.kind === "credit_note";
  const unsigned = inv.etimsStatus === "pending" || inv.etimsStatus === "failed" || inv.etimsStatus === "exported";
  return (
    <>
      <PageHead
        eyebrow={credit ? "Credit note" : "Invoice"}
        title={inv.number}
        actions={<div className="flex flex-wrap gap-2"><Status s={inv.status} label={credit ? "Credit note" : undefined} /><EtimsPill status={inv.etimsStatus} /></div>}
      >
        <Link href={`/documents/invoice/${inv.id}`} target="_blank" className="font-semibold underline underline-offset-4">Open the printable {credit ? "credit note" : "invoice"}</Link>
        {original && <> · Reverses <Link href={`/admin/invoices/${original.id}`} className="font-semibold underline underline-offset-4">{original.number}</Link></>}
        {credits.map((c) => <span key={c.id}> · Cancelled by credit note <Link href={`/admin/invoices/${c.id}`} className="font-semibold underline underline-offset-4">{c.number}</Link></span>)}
      </PageHead>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid h-fit gap-6">
          <Card>
            <CardTitle>Lines and tax</CardTitle>
            <Table
              head={["Description", "Qty", "Unit price", "Tax", "Taxable (incl. tax)", "VAT"]}
              rows={lines.map((l) => [l.description, l.quantity, formatKES(l.unitCents), `${l.taxType} · ${TAX_TYPES[l.taxType as TaxType]?.label ?? l.taxType}`, formatKES(l.grossCents ?? l.quantity * l.unitCents), formatKES(l.taxCents)])}
            />
            <DL
              items={[
                ["Prices", inv.taxInclusive ? "Include VAT (VAT worked out from the price)" : "Before VAT (VAT added on top)"],
                ["Seller VAT status when issued", inv.vatRegistered ? "VAT-registered" : "Not VAT-registered"],
                ["Net amount", formatKES(inv.subtotalCents)],
                ["VAT", formatKES(inv.vatCents)],
                ["Total", formatKES(inv.totalCents)],
                ...(!credit ? ([["Paid", formatKES(inv.paidCents)]] as [string, React.ReactNode][]) : []),
                ["Buyer", `${inv.buyerName}${inv.buyerKraPin ? ` · KRA PIN ${inv.buyerKraPin}` : ""}`],
                ["Issued", formatDate(inv.issuedAt, true)],
              ]}
            />
          </Card>
          <Card>
            <CardTitle>KRA eTIMS</CardTitle>
            <DL
              items={[
                ["Status", <EtimsPill key="s" status={inv.etimsStatus} />],
                ["CU serial no.", inv.etimsSdcId],
                ["CU invoice no.", inv.etimsRcptNo ? `${inv.etimsSdcId ?? ""}/${inv.etimsRcptNo}` : null],
                ["Internal data", inv.etimsInternalData],
                ["Receipt signature", inv.etimsSignature],
                ["Signed", inv.etimsSignedAt ? formatDate(inv.etimsSignedAt, true) : null],
                ["How", inv.etimsSource === "oscu" ? "Sent automatically" : inv.etimsSource === "manual" ? "Entered from the eTIMS portal" : null],
                ["Our eTIMS invoice no.", inv.etimsInvoiceNo],
                ["Attempts", inv.etimsAttempts || null],
                ["Last error", inv.etimsError ? <span key="e" className="text-danger">{inv.etimsError}</span> : null],
              ]}
            />
          </Card>
        </div>
        <div className="grid h-fit gap-6">
          {write && unsigned && ready.live && (
            <Card>
              <CardTitle>Send to KRA</CardTitle>
              <p className="-mt-2 mb-4 text-sm text-ink-soft">Sends this {credit ? "credit note" : "invoice"} to KRA eTIMS now and prints the signature and QR code on it.</p>
              <ActionForm action={adminEtimsSend}>
                <input type="hidden" name="invoiceId" value={inv.id} />
                <SubmitButton className="btn btn-lime" pendingLabel="Sending to KRA…">Send to KRA now</SubmitButton>
              </ActionForm>
            </Card>
          )}
          {write && unsigned && (
            <Card>
              <CardTitle>Record from the eTIMS portal</CardTitle>
              <p className="-mt-2 mb-4 text-sm text-ink-soft">Issued this in the KRA eTIMS portal or app? Copy the control unit details from KRA&apos;s copy so they print on AUVIRA&apos;s invoice.</p>
              <ActionForm action={adminEtimsRecord} className="grid gap-3">
                <input type="hidden" name="invoiceId" value={inv.id} />
                <Input name="sdcId" label="CU serial number (SCU ID)" required placeholder="KRACU0100000001" />
                <Input name="rcptNo" label="CU invoice number" required inputMode="numeric" />
                <Input name="signature" label="Receipt signature" required />
                <Input name="internalData" label="Internal data" />
                <Input name="signedAt" label="Date and time on KRA's copy" type="datetime-local" />
                <SubmitButton>Save eTIMS details</SubmitButton>
              </ActionForm>
            </Card>
          )}
          {write && !credit && inv.status !== "void" && (
            <Card>
              <CardTitle>Cancel with a credit note</CardTitle>
              <p className="-mt-2 mb-4 text-sm text-ink-soft">
                KRA does not allow a signed invoice to be edited or deleted. A credit note for the full amount cancels it{inv.etimsStatus === "submitted" ? " and is sent to KRA" : ""}. Refund any payment separately in Payments.
              </p>
              <ActionForm action={adminCreditNote} className="grid gap-3">
                <input type="hidden" name="invoiceId" value={inv.id} />
                <Select name="reason" label="Reason" required options={Object.entries(ETIMS_CODES.refundReasons).map(([value, label]) => ({ value, label }))} />
                <SubmitButton className="btn btn-ghost">Issue credit note</SubmitButton>
              </ActionForm>
            </Card>
          )}
          {write && !credit && (
            <Card>
              <CardTitle>Email</CardTitle>
              <p className="-mt-2 mb-4 text-sm text-ink-soft">{inv.emailedAt ? `Last emailed ${formatDate(inv.emailedAt, true)}${inv.emailedTo ? ` to ${inv.emailedTo}` : ""}.` : "Not emailed yet."}</p>
              <ActionForm action={adminEmailBilling}>
                <input type="hidden" name="invoiceId" value={inv.id} />
                <SubmitButton className="btn btn-ghost" pendingLabel="Sending…">{inv.emailedAt ? "Email it again" : "Email it now"}</SubmitButton>
              </ActionForm>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
