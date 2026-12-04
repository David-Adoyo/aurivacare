import type { Metadata } from "next";
import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Status, Table } from "@/components/app/ui";
import { findService } from "@/config/services";
import { formatDate, formatKES, humanise } from "@/lib/format";
import { BOOKING_STATUSES } from "@/lib/states";

// Everyday stages are tabs; exceptional ones sit under "More" to keep the row short.
const MAIN = ["", "submitted", "under_review", "quoted", "accepted", "scheduled", "assigned", "in_progress", "completed"] as const;
const MORE = BOOKING_STATUSES.filter((st) => !(MAIN as readonly string[]).includes(st));

export const metadata: Metadata = { title: "Bookings · Admin", robots: { index: false } };

export default async function AdminBookings({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!(await guard("bookings"))) return <Forbidden />;
  const { status } = await searchParams;
  const db = await getDb();
  const current = status ?? "";
  const grouped = await db.select({ status: schema.bookings.status, n: count() }).from(schema.bookings).groupBy(schema.bookings.status);
  const counts: Record<string, number> = Object.fromEntries(grouped.map((g) => [g.status, g.n]));
  counts[""] = grouped.reduce((t, g) => t + g.n, 0);
  const moreActive = (MORE as readonly string[]).includes(current);
  const pill = (st: string) => (
    <Link
      key={st}
      href={st ? `/admin/bookings?status=${st}` : "/admin/bookings"}
      aria-current={current === st ? "page" : undefined}
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium ${current === st ? "bg-navy text-paper" : "bg-paper ring-1 ring-line hover:bg-mist"}`}
    >
      {st ? humanise(st) : "All"}
      {(counts[st] ?? 0) > 0 && <span className={`text-xs ${current === st ? "text-lime" : "text-ink-soft"}`}>{counts[st]}</span>}
    </Link>
  );
  const rows = await db.select().from(schema.bookings).where(status ? eq(schema.bookings.status, status) : undefined).orderBy(desc(schema.bookings.createdAt)).limit(200);
  return (
    <>
      <PageHead eyebrow="Operations" title="Bookings" />
      <nav aria-label="Filter bookings by status" className="mb-4 flex flex-wrap items-center gap-1">
        {MAIN.map((st) => pill(st))}
        <div className="group relative">
          <button
            type="button"
            aria-haspopup="true"
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium ${moreActive ? "bg-navy text-paper" : "bg-paper ring-1 ring-line hover:bg-mist"}`}
          >
            {moreActive ? humanise(current) : "More"}
            {moreActive && <span className="text-xs text-lime">{counts[current] ?? 0}</span>}
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden className="transition-transform group-hover:rotate-180 group-focus-within:rotate-180"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <div className="absolute left-0 top-full z-20 hidden pt-1.5 group-hover:block group-focus-within:block max-sm:fixed max-sm:inset-x-2.5 max-sm:top-auto">
            <ul className="grid min-w-[200px] gap-0.5 rounded-[16px] bg-paper p-1.5 shadow-[var(--shadow-lift)] ring-1 ring-line">
              {MORE.map((st) => (
                <li key={st}>
                  <Link
                    href={`/admin/bookings?status=${st}`}
                    aria-current={current === st ? "page" : undefined}
                    className={`flex min-h-10 items-center justify-between gap-4 rounded-[10px] px-3 text-sm ${current === st ? "bg-navy text-paper" : "hover:bg-mist"}`}
                  >
                    {humanise(st)} <span className={`text-xs ${current === st ? "text-lime" : "text-ink-soft"}`}>{counts[st] ?? 0}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </nav>
      <Card>
        <Table
          head={["Ref", "Service", "Area", "Date", "Price", "Created", "Status"]}
          rows={rows.map((b) => [
            <Link key="r" className="font-semibold hover:underline" href={`/admin/bookings/${b.id}`}>{b.ref}</Link>,
            findService(b.serviceSlug)?.service.name ?? humanise(b.serviceSlug),
            b.area,
            b.date ? formatDate(b.date) : "Flexible",
            formatKES(b.priceCents),
            formatDate(b.createdAt),
            <span key="s" className="flex items-center gap-1"><Status s={b.status} />{b.isDemo && <span className="text-[10px] font-bold uppercase text-ink-soft">demo</span>}</span>,
          ])}
        />
      </Card>
    </>
  );
}
