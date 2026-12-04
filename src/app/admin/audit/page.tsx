import type { Metadata } from "next";
import { and, desc, eq, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Table } from "@/components/app/ui";
import { formatDate, humanise } from "@/lib/format";

export const metadata: Metadata = { title: "Audit log · Admin", robots: { index: false } };

export default async function AdminAudit({ searchParams }: { searchParams: Promise<{ action?: string; resource?: string }> }) {
  if (!(await guard("audit"))) return <Forbidden />;
  const sp = await searchParams;
  const db = await getDb();
  const where: SQL[] = [];
  if (sp.action) where.push(eq(schema.auditLogs.action, sp.action));
  if (sp.resource) where.push(eq(schema.auditLogs.resourceType, sp.resource));
  const rows = await db.select().from(schema.auditLogs).where(where.length ? and(...where) : undefined).orderBy(desc(schema.auditLogs.createdAt)).limit(300);
  return (
    <>
      <PageHead eyebrow="System" title="Audit log">Append-only record of sign-ins, access denials, reveals, status changes and money movements.</PageHead>
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input name="action" defaultValue={sp.action} placeholder="Action, e.g. access_denied" aria-label="Filter by action" className="min-h-11 rounded-full border border-line bg-paper px-4 text-sm" />
        <input name="resource" defaultValue={sp.resource} placeholder="Resource, e.g. booking" aria-label="Filter by resource" className="min-h-11 rounded-full border border-line bg-paper px-4 text-sm" />
        <button className="btn btn-ink !min-h-11 text-sm">Filter</button>
      </form>
      <Card>
        <Table
          head={["When", "Actor roles", "Action", "Resource", "Details", "IP"]}
          rows={rows.map((r) => [
            formatDate(r.createdAt, true),
            r.actorRoles,
            humanise(r.action),
            `${r.resourceType}${r.resourceId ? ` · ${r.resourceId.slice(0, 8)}` : ""}`,
            <code key="m" className="block max-w-[340px] truncate text-xs">{r.meta ? JSON.stringify(r.meta) : ""}</code>,
            r.ip ?? "—",
          ])}
        />
      </Card>
    </>
  );
}
