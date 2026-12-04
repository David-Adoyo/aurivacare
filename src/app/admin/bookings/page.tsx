import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Status, Table } from "@/components/app/ui";
import { findService } from "@/config/services";
import { formatDate, formatKES, humanise } from "@/lib/format";
import { BOOKING_STATUSES } from "@/lib/states";

export const metadata: Metadata = { title: "Bookings · Admin", robots: { index: false } };

export default async function AdminBookings({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!(await guard("bookings"))) return <Forbidden />;
  const { status } = await searchParams;
  const db = await getDb();
  const rows = await db.select().from(schema.bookings).where(status ? eq(schema.bookings.status, status) : undefined).orderBy(desc(schema.bookings.createdAt)).limit(200);
  return (
    <>
      <PageHead eyebrow="Operations" title="Bookings" />
      <nav aria-label="Filter" className="no-scrollbar mb-4 flex gap-1 overflow-x-auto">
        {["", ...BOOKING_STATUSES].map((s) => (
          <Link key={s} href={s ? `/admin/bookings?status=${s}` : "/admin/bookings"} aria-current={(status ?? "") === s ? "page" : undefined} className={`inline-flex min-h-10 shrink-0 items-center rounded-full px-3.5 text-sm font-medium ${(status ?? "") === s ? "bg-navy text-paper" : "bg-paper ring-1 ring-line hover:bg-mist"}`}>
            {s ? humanise(s) : "All"}
          </Link>
        ))}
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
