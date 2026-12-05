import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Status, Table } from "@/components/app/ui";
import { formatDate, formatKES } from "@/lib/format";
import { etims } from "@/server/services/commerce";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { adminEmailBilling } from "@/server/actions/billing";

export const metadata: Metadata = { title: "Invoices · Admin", robots: { index: false } };

export default async function AdminInvoices() {
  const u = await guard("invoices");
  if (!u) return <Forbidden />;
  const db = await getDb();
  const rows = await db.select().from(schema.invoices).orderBy(desc(schema.invoices.issuedAt)).limit(300);
  const pending = rows.filter((r) => r.etimsStatus === "pending").length;
  const canWrite = can(u.roles, "invoices", "write");
  return (
    <>
      <PageHead
        eyebrow="Finance"
        title="Invoices"
        actions={can(u.roles, "invoices", "export") && pending > 0 ? <a download className="btn btn-ink !min-h-11 text-sm" href="/api/admin/etims">Export {pending} for eTIMS (CSV)</a> : undefined}
      >
        {etims.live() ? "eTIMS is connected." : "eTIMS credentials are not set: invoices stay pending and are exported as CSV for manual submission."} VAT is charged only when VAT_REGISTERED is enabled. Invoices are emailed to the customer automatically when issued, and receipts when a payment is confirmed.
      </PageHead>
      <Card>
        <Table
          head={["Number", "Buyer", "KRA PIN", "Issued", "Total", "Paid", "Status", "eTIMS", "Emailed"]}
          rows={rows.map((i) => [<Link key="n" href={`/documents/invoice/${i.id}`} target="_blank" className="font-semibold underline underline-offset-4">{i.number}</Link>, i.buyerName, i.buyerKraPin ?? "—", formatDate(i.issuedAt), formatKES(i.totalCents), formatKES(i.paidCents), <Status key="s" s={i.status} />, <Status key="e" s={i.etimsStatus === "pending" ? "pending" : "completed"} label={i.etimsStatus} />, <div key="m" className="grid gap-1 text-xs">
            <span className="text-ink-soft">{i.emailedAt ? `${formatDate(i.emailedAt, true)}` : "Not yet"}</span>
            {canWrite && (
              <ActionForm action={adminEmailBilling}>
                <input type="hidden" name="invoiceId" value={i.id} />
                <SubmitButton className="font-semibold underline underline-offset-4" pendingLabel="Sending…">{i.emailedAt ? "Send again" : "Send now"}</SubmitButton>
              </ActionForm>
            )}
          </div>])}
        />
      </Card>
    </>
  );
}
