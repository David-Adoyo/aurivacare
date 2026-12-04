import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Status, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input } from "@/components/app/fields";
import { adminReconcile, adminRefund } from "@/server/actions/admin";
import { formatDate, formatKES, maskPhone } from "@/lib/format";

export const metadata: Metadata = { title: "Payments · Admin", robots: { index: false } };

export default async function AdminPayments() {
  const u = await guard("payments");
  if (!u) return <Forbidden />;
  const db = await getDb();
  const [rows, events, refunds] = await Promise.all([
    db.select({ p: schema.payments, i: schema.invoices }).from(schema.payments).innerJoin(schema.invoices, eq(schema.invoices.id, schema.payments.invoiceId)).orderBy(desc(schema.payments.createdAt)).limit(200),
    db.select().from(schema.paymentEvents).orderBy(desc(schema.paymentEvents.createdAt)).limit(30),
    db.select().from(schema.refunds).orderBy(desc(schema.refunds.createdAt)),
  ]);
  const write = can(u.roles, "payments", "write");
  const approve = can(u.roles, "payments", "approve");
  return (
    <>
      <PageHead eyebrow="Finance" title="Payments">A payment is marked paid only by a verified M-Pesa callback or status query whose amount matches the request.</PageHead>
      <div className="grid gap-6">
        <Card>
          <Table
            head={["Invoice", "Amount", "Phone", "Provider", "Receipt", "Created", "Status", ""]}
            rows={rows.map(({ p, i }) => [
              i.number,
              formatKES(p.amountCents),
              maskPhone(p.phone),
              p.provider === "mpesa_simulator" ? "Simulator" : "M-Pesa",
              p.receipt ?? "—",
              formatDate(p.createdAt, true),
              <Status key="s" s={p.status} />,
              p.status === "pending" && write ? (
                <ActionForm key="r" action={adminReconcile}><input type="hidden" name="id" value={p.id} /><SubmitButton className="text-sm underline">Query status</SubmitButton></ActionForm>
              ) : p.status === "paid" && approve ? (
                <details key="f" className="text-sm"><summary className="cursor-pointer underline">Refund</summary>
                  <ActionForm action={adminRefund} className="mt-2 grid w-64 gap-2"><input type="hidden" name="id" value={p.id} /><Input name="amount" label="KES" required /><Input name="reason" label="Reason" required /><SubmitButton className="btn btn-ghost !min-h-9 text-xs">Record refund</SubmitButton></ActionForm>
                </details>
              ) : null,
            ])}
          />
        </Card>
        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardTitle>Callback log</CardTitle>
            <Table empty="No callbacks yet." head={["Time", "Kind", "Checkout ID", "Outcome"]} rows={events.map((e) => [formatDate(e.createdAt, true), e.kind, <code key="c" className="text-xs">{e.checkoutRequestId?.slice(-14) ?? "—"}</code>, <Status key="o" s={e.outcome === "applied" ? "paid" : e.outcome === "duplicate" ? "neutral" : "failed"} label={e.outcome} />])} />
          </Card>
          <Card>
            <CardTitle>Refunds</CardTitle>
            <Table empty="No refunds." head={["Amount", "Reason", "When", "Status"]} rows={refunds.map((r) => [formatKES(r.amountCents), r.reason, formatDate(r.createdAt), <Status key="s" s={r.status === "processed" ? "paid" : "pending"} label={r.status} />])} />
          </Card>
        </div>
      </div>
    </>
  );
}
