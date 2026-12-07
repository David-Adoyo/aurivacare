import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { requireRole } from "@/server/auth/session";
import { Card, CardTitle, Empty, PageHead, Status, Table } from "@/components/app/ui";
import { findService } from "@/config/services";
import { formatDate, formatKES } from "@/lib/format";
import { CONTRACT_STATUS_LABEL, frequencyOf } from "@/lib/contracts";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default async function AccountHome() {
  const u = await requireRole("customer", "/account");
  const db = await getDb();
  const [bookings, quotes, invoices, notes, contracts] = await Promise.all([
    db.select().from(schema.bookings).where(eq(schema.bookings.customerId, u.id)).orderBy(desc(schema.bookings.createdAt)),
    db.select().from(schema.quoteRequests).where(eq(schema.quoteRequests.customerId, u.id)).orderBy(desc(schema.quoteRequests.createdAt)),
    db.select().from(schema.invoices).where(eq(schema.invoices.customerId, u.id)).orderBy(desc(schema.invoices.issuedAt)),
    db.select().from(schema.notifications).where(eq(schema.notifications.userId, u.id)).orderBy(desc(schema.notifications.createdAt)).limit(8),
    db.select().from(schema.cleaningContracts).where(eq(schema.cleaningContracts.customerId, u.id)).orderBy(desc(schema.cleaningContracts.createdAt)),
  ]);
  const notesInApp = notes.filter((n) => n.channel === "in_app");
  const needsAction = contracts.filter((c) => c.status === "offered").length + bookings.filter((b) => b.status === "quoted").length + invoices.filter((i) => i.kind === "invoice" && i.status !== "paid" && i.status !== "void").length;
  return (
    <>
      <PageHead
        eyebrow="Overview"
        title={`Hello${u.name ? `, ${u.name.split(" ")[0]}` : ""}.`}
        actions={
          <>
            <Link href="/book" className="btn btn-lime !min-h-11">Book a clean</Link>
            <Link href="/regular-cleaning" className="btn btn-ghost !min-h-11">Regular cleaning</Link>
            <Link href="/quote" className="btn btn-ghost !min-h-11">Request a quote</Link>
          </>
        }
      >
        {needsAction > 0 ? `${needsAction} item${needsAction > 1 ? "s" : ""} need${needsAction > 1 ? "" : "s"} your attention.` : "Everything is up to date."}
      </PageHead>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-6">
          <Card>
            <CardTitle>Bookings</CardTitle>
            {bookings.length ? (
              <Table
                head={["Reference", "Service", "Date", "Price", "Status"]}
                rows={bookings.map((b) => [
                  <Link key="r" href={`/account/bookings/${b.id}`} className="font-semibold underline-offset-4 hover:underline">{b.ref}</Link>,
                  findService(b.serviceSlug)?.service.name ?? b.serviceSlug,
                  b.date ? formatDate(b.date) : "Flexible",
                  b.status === "submitted" ? "Being confirmed" : formatKES(b.priceCents),
                  <Status key="s" s={b.status} label={b.status === "quoted" ? "Price ready" : undefined} />,
                ])}
              />
            ) : (
              <Empty title="No bookings yet" cta={{ href: "/book", label: "Book your first clean" }}>Book a home or Airbnb clean in four short steps.</Empty>
            )}
          </Card>
          {contracts.length > 0 && (
            <Card>
              <CardTitle>Regular cleaning contracts</CardTitle>
              <Table
                head={["Reference", "Service", "How often", "Price", "Status"]}
                rows={contracts.map((c) => [
                  <Link key="r" href={`/account/contracts/${c.id}`} className="font-semibold hover:underline">{c.number ?? c.ref}</Link>,
                  findService(c.serviceSlug)?.service.name ?? c.serviceSlug,
                  frequencyOf(c.frequency)?.label ?? c.frequency,
                  c.visitCents ? `${formatKES(c.visitCents)} / visit` : "Being prepared",
                  <Status key="s" s={c.status === "requested" ? "under_review" : c.status === "offered" ? "quoted" : c.status} label={CONTRACT_STATUS_LABEL[c.status]} />,
                ])}
              />
            </Card>
          )}
          <Card>
            <CardTitle>Quote requests</CardTitle>
            <Table
              empty="No quote requests yet."
              head={["Reference", "Project", "Area", "Submitted", "Status"]}
              rows={quotes.map((q) => [
                <Link key="r" href={`/account/quotes/${q.id}`} className="font-semibold hover:underline">{q.ref}</Link>,
                q.projectType,
                q.area,
                formatDate(q.createdAt),
                <Status key="s" s={q.status === "published" ? "under_review" : q.status} />,
              ])}
            />
          </Card>
          <Card>
            <CardTitle>Invoices</CardTitle>
            <Table
              empty="No invoices yet. You receive one after you accept a price."
              head={["Number", "Issued", "Total", "Paid", "Status"]}
              rows={invoices.map((i) => [
                <Link key="r" href={`/account/invoices/${i.id}`} className="font-semibold hover:underline">{i.number}</Link>,
                formatDate(i.issuedAt),
                formatKES(i.totalCents),
                formatKES(i.paidCents),
                <Status key="s" s={i.status} label={i.kind === "credit_note" ? "Credit note" : undefined} />,
              ])}
            />
          </Card>
        </div>
        <Card className="h-fit">
          <CardTitle>Updates</CardTitle>
          {notesInApp.length ? (
            <ul className="grid gap-4">
              {notesInApp.map((n) => (
                <li key={n.id} className="border-b border-line pb-4 last:border-0 last:pb-0">
                  <p className="text-sm font-semibold">{n.subject}</p>
                  <p className="mt-1 text-sm text-ink-soft">{n.body}</p>
                  <p className="mt-1 text-xs text-ink-soft">{formatDate(n.createdAt, true)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">Updates about your bookings appear here.</p>
          )}
        </Card>
      </div>
    </>
  );
}
