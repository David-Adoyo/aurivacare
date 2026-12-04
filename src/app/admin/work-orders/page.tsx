import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Status, Table } from "@/components/app/ui";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Work orders · Admin", robots: { index: false } };

export default async function AdminWorkOrders() {
  if (!(await guard("work_orders"))) return <Forbidden />;
  const db = await getDb();
  const rows = await db.select({ w: schema.workOrders, p: schema.partnerCompanies }).from(schema.workOrders).leftJoin(schema.partnerCompanies, eq(schema.partnerCompanies.id, schema.workOrders.partnerId)).orderBy(desc(schema.workOrders.createdAt));
  return (
    <>
      <PageHead eyebrow="Operations" title="Work orders" />
      <Card>
        <Table
          head={["Ref", "Partner", "Scheduled", "Checked in", "Status"]}
          rows={rows.map(({ w, p }) => [
            <Link key="r" className="font-semibold hover:underline" href={`/admin/work-orders/${w.id}`}>{w.ref}</Link>,
            p?.name ?? "AUVIRA CARE team",
            w.scheduledDate ? formatDate(w.scheduledDate) : "—",
            w.checkInAt ? formatDate(w.checkInAt, true) : "—",
            <Status key="s" s={w.status} />,
          ])}
        />
      </Card>
    </>
  );
}
