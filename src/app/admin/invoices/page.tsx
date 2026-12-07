import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Status, Table } from "@/components/app/ui";
import { EtimsPill } from "@/components/app/EtimsPill";
import { formatDate, formatKES } from "@/lib/format";
import { etimsReadiness } from "@/server/services/etims";
import { getBusiness } from "@/server/business";

export const metadata: Metadata = { title: "Invoices · Admin", robots: { index: false } };

export default async function AdminInvoices() {
  const u = await guard("invoices");
  if (!u) return <Forbidden />;
  const db = await getDb();
  const [rows, ready, b] = await Promise.all([db.select().from(schema.invoices).orderBy(desc(schema.invoices.issuedAt)).limit(300), etimsReadiness(), getBusiness()]);
  const unsigned = rows.filter((r) => r.etimsStatus === "pending" || r.etimsStatus === "failed").length;
  const failed = rows.filter((r) => r.etimsStatus === "failed").length;
  return (
    <>
      <PageHead
        eyebrow="Finance"
        title="Invoices"
        actions={can(u.roles, "invoices", "export") && unsigned > 0 && !ready.live ? <a download className="btn btn-ink !min-h-11 text-sm" href="/api/admin/etims">Export {unsigned} for the eTIMS portal (CSV)</a> : undefined}
      >
        {b.vatRegistered() ? "VAT-registered: invoices charge 16% VAT (eTIMS band B)." : "Not VAT-registered: invoices are Non-VAT (eTIMS band D), with no VAT charged."} Invoices are emailed to the customer when issued, and receipts when a payment is confirmed.
      </PageHead>
      <div role="status" className={`mb-6 rounded-[14px] px-4 py-3 text-sm ${ready.live ? "bg-lime-soft" : "border border-dashed border-line bg-mist"}`}>
        {ready.live ? (
          <p>
            <span className="font-semibold">KRA eTIMS is connected{ready.env === "sandbox" ? " (sandbox: test mode)" : ""}.</span> Every invoice is sent to KRA the moment it is issued and printed with KRA&apos;s control unit details and QR code. Anything KRA has not signed is retried daily.
            {failed > 0 && <span className="font-semibold text-danger"> {failed} need attention: open them to see why.</span>}
          </p>
        ) : (
          <>
            <p className="font-semibold">KRA eTIMS is not connected yet: invoices wait as &ldquo;pending&rdquo;.</p>
            <p className="mt-1 text-ink-soft">Still needed: {ready.missing.join(" · ")}. Until then, submit invoices in the KRA eTIMS portal and record the control unit details on each invoice (or export them as CSV).</p>
          </>
        )}
      </div>
      <Card>
        <Table
          head={["Number", "Buyer", "KRA PIN", "Issued", "Total", "VAT", "Paid", "Status", "eTIMS"]}
          rows={rows.map((i) => [
            <Link key="n" href={`/admin/invoices/${i.id}`} className="font-semibold underline underline-offset-4">{i.number}</Link>,
            i.buyerName,
            i.buyerKraPin ?? "—",
            formatDate(i.issuedAt),
            formatKES(i.kind === "credit_note" ? -i.totalCents : i.totalCents),
            i.vatCents ? formatKES(i.vatCents) : "—",
            i.kind === "credit_note" ? "—" : formatKES(i.paidCents),
            <Status key="s" s={i.status} label={i.kind === "credit_note" ? "Credit note" : undefined} />,
            <EtimsPill key="e" status={i.etimsStatus} />,
          ])}
        />
      </Card>
    </>
  );
}
