import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Status, Table } from "@/components/app/ui";
import { findFamily } from "@/config/services";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Partners · Admin", robots: { index: false } };

export default async function AdminPartners() {
  if (!(await guard("partners"))) return <Forbidden />;
  const db = await getDb();
  const rows = await db.select().from(schema.partnerCompanies).orderBy(desc(schema.partnerCompanies.createdAt));
  return (
    <>
      <PageHead eyebrow="Partners" title="Partner verification" />
      <Card>
        <Table
          head={["Company", "Categories", "Areas", "Capacity", "Joined", "Status"]}
          rows={rows.map((p) => [
            <Link key="n" className="font-semibold hover:underline" href={`/admin/partners/${p.id}`}>{p.name}</Link>,
            p.families.map((f) => findFamily(f)?.name ?? f).join(", "),
            p.areas.join(", "),
            p.staffCapacity ?? "—",
            formatDate(p.createdAt),
            <Status key="s" s={p.status} />,
          ])}
        />
      </Card>
    </>
  );
}
