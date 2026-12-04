import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Status, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { adminPayout } from "@/server/actions/admin";
import { formatDate, formatKES } from "@/lib/format";
import { T } from "@/components/ui/T";

export const metadata: Metadata = { title: "Payouts · Admin", robots: { index: false } };

export default async function AdminPayouts() {
  const u = await guard("payouts");
  if (!u) return <Forbidden />;
  const db = await getDb();
  const rows = await db.select({ x: schema.payouts, p: schema.partnerCompanies }).from(schema.payouts).leftJoin(schema.partnerCompanies, eq(schema.partnerCompanies.id, schema.payouts.partnerId)).orderBy(desc(schema.payouts.createdAt));
  const approve = can(u.roles, "payouts", "approve");
  return (
    <>
      <PageHead eyebrow="Finance" title="Partner payouts">Commission model: <T k="COMMISSION_MODEL" fallback="not set" />. Payouts are created at sign-off and paid manually or via M-Pesa B2C once enabled.</PageHead>
      <Card>
        <Table
          empty="No payouts yet."
          head={["Partner", "Gross", "Commission", "Net", "Created", "Status", ""]}
          rows={rows.map(({ x, p }) => [
            p?.name ?? "—",
            formatKES(x.grossCents),
            formatKES(x.commissionCents),
            formatKES(x.netCents),
            formatDate(x.createdAt),
            <Status key="s" s={x.status} />,
            approve && x.status !== "paid" ? (
              <ActionForm key="a" action={adminPayout}>
                <input type="hidden" name="id" value={x.id} />
                <SubmitButton className="btn btn-ghost !min-h-9 text-xs" name="to" value={x.status === "pending" ? "approved" : "paid"}>{x.status === "pending" ? "Approve" : "Mark paid"}</SubmitButton>
              </ActionForm>
            ) : null,
          ])}
        />
      </Card>
    </>
  );
}
