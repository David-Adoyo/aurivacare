import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Status, Table } from "@/components/app/ui";
import { formatDate, formatKES } from "@/lib/format";

export const metadata: Metadata = { title: "Quotes · Admin", robots: { index: false } };

export default async function AdminQuotes() {
  if (!(await guard("quotes"))) return <Forbidden />;
  const db = await getDb();
  const rows = await db.select().from(schema.quoteRequests).orderBy(desc(schema.quoteRequests.createdAt)).limit(200);
  return (
    <>
      <PageHead eyebrow="Operations" title="Quote requests" />
      <Card>
        <Table
          head={["Ref", "Project", "Organisation", "Area", "Budget", "Received", "Status"]}
          rows={rows.map((q) => [
            <Link key="r" className="font-semibold hover:underline" href={`/admin/quotes/${q.id}`}>{q.ref}</Link>,
            q.projectType,
            q.organisation ?? "—",
            q.area,
            q.budgetCents ? formatKES(q.budgetCents) : "—",
            formatDate(q.createdAt),
            <Status key="s" s={q.status} />,
          ])}
        />
      </Card>
    </>
  );
}
