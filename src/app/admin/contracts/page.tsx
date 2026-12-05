import type { Metadata } from "next";
import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Status, Table } from "@/components/app/ui";
import { findService } from "@/config/services";
import { formatDate, formatKES } from "@/lib/format";
import { CONTRACT_STATUS_LABEL, frequencyOf } from "@/lib/contracts";

export const metadata: Metadata = { title: "Cleaning contracts · Admin", robots: { index: false } };

const TABS = ["", "requested", "offered", "active", "paused", "ended", "cancelled", "declined"] as const;
const tone = (s: string) => (s === "requested" ? "submitted" : s === "offered" ? "quoted" : s);

export default async function AdminContracts({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!(await guard("contracts"))) return <Forbidden />;
  const { status } = await searchParams;
  const current = (TABS as readonly string[]).includes(status ?? "") ? (status ?? "") : "";
  const db = await getDb();
  const [rows, grouped] = await Promise.all([
    db.select().from(schema.cleaningContracts).where(current ? eq(schema.cleaningContracts.status, current) : undefined).orderBy(desc(schema.cleaningContracts.createdAt)).limit(200),
    db.select({ status: schema.cleaningContracts.status, n: count() }).from(schema.cleaningContracts).groupBy(schema.cleaningContracts.status),
  ]);
  const counts: Record<string, number> = Object.fromEntries(grouped.map((g) => [g.status, g.n]));
  counts[""] = grouped.reduce((t, g) => t + g.n, 0);
  return (
    <>
      <PageHead eyebrow="Operations" title="Cleaning contracts">
        Regular cleaning on a 3, 6 or 12-month contract. Price new requests and send the contract; once the customer accepts, schedule visits and invoice each month.
      </PageHead>
      <nav aria-label="Filter contracts by status" className="mb-4 flex flex-wrap gap-1">
        {TABS.map((st) => (
          <Link
            key={st}
            href={st ? `/admin/contracts?status=${st}` : "/admin/contracts"}
            aria-current={current === st ? "page" : undefined}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium ${current === st ? "bg-navy text-paper" : "bg-paper ring-1 ring-line hover:bg-mist"}`}
          >
            {st ? CONTRACT_STATUS_LABEL[st] : "All"}
            {(counts[st] ?? 0) > 0 && <span className={`text-xs ${current === st ? "text-lime" : "text-ink-soft"}`}>{counts[st]}</span>}
          </Link>
        ))}
      </nav>
      <Card>
        <Table
          empty="No contracts here yet."
          head={["Reference", "Customer", "Service", "How often", "Per visit", "Start", "Status"]}
          rows={rows.map((c) => [
            <Link key="r" href={`/admin/contracts/${c.id}`} className="font-semibold hover:underline">{c.number ?? c.ref}</Link>,
            c.organisation ?? c.contactName,
            findService(c.serviceSlug)?.service.name ?? c.serviceSlug,
            frequencyOf(c.frequency)?.label ?? c.frequency,
            c.visitCents ? formatKES(c.visitCents) : "To price",
            c.startDate ? formatDate(c.startDate) : "—",
            <Status key="s" s={tone(c.status)} label={CONTRACT_STATUS_LABEL[c.status]} />,
          ])}
        />
      </Card>
    </>
  );
}
