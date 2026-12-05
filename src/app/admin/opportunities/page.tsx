import type { Metadata } from "next";
import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Status, Table } from "@/components/app/ui";
import { OpportunityForm } from "@/components/app/OpportunityForm";
import { findService } from "@/config/services";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Opportunities · Admin", robots: { index: false } };

export default async function AdminOpportunities() {
  const u = await guard("opportunities");
  if (!u) return <Forbidden />;
  const db = await getDb();
  const rows = await db
    .select({ o: schema.opportunities, quotes: count(schema.partnerQuotations.id) })
    .from(schema.opportunities)
    .leftJoin(schema.partnerQuotations, eq(schema.partnerQuotations.opportunityId, schema.opportunities.id))
    .groupBy(schema.opportunities.id)
    .orderBy(desc(schema.opportunities.createdAt));
  return (
    <>
      <PageHead eyebrow="Partners" title="Opportunities" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
        <Card>
          <Table
            head={["Ref", "Service", "Area", "Quotes close", "Quotes", "Status"]}
            rows={rows.map(({ o, quotes }) => [
              <Link key="r" className="font-semibold hover:underline" href={`/admin/opportunities/${o.id}`}>{o.ref}</Link>,
              findService(o.serviceSlug)?.service.name ?? o.serviceSlug,
              o.area,
              formatDate(o.deadline),
              quotes,
              <Status key="s" s={o.status} />,
            ])}
          />
        </Card>
        {can(u.roles, "opportunities", "write") && (
          <Card className="h-fit">
            <CardTitle>New opportunity</CardTitle>
            <OpportunityForm />
          </Card>
        )}
      </div>
    </>
  );
}
