import type { Metadata } from "next";
import Link from "next/link";
import { count, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { PageHead } from "@/components/app/ui";
import { dbKind } from "@/server/db";
import { missingRequired } from "@/config/business";
import { getBusiness } from "@/server/business";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminHome() {
  const u = await requireStaff();
  const db = await getDb();
  const n = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
  const tiles: { href: string; label: string; value: number; hint: string; show: boolean }[] = [
    { href: "/admin/bookings", label: "Bookings to confirm", value: await n(db.select({ n: count() }).from(schema.bookings).where(inArray(schema.bookings.status, ["submitted", "under_review"]))), hint: "Need a confirmed price", show: can(u.roles, "bookings") },
    { href: "/admin/quotes", label: "Quote requests", value: await n(db.select({ n: count() }).from(schema.quoteRequests).where(inArray(schema.quoteRequests.status, ["submitted", "under_review"]))), hint: "Awaiting review", show: can(u.roles, "quotes") },
    { href: "/admin/contracts?status=requested", label: "Contract requests", value: await n(db.select({ n: count() }).from(schema.cleaningContracts).where(eq(schema.cleaningContracts.status, "requested"))), hint: "Need pricing", show: can(u.roles, "contracts") },
    { href: "/admin/opportunities", label: "Open opportunities", value: await n(db.select({ n: count() }).from(schema.opportunities).where(eq(schema.opportunities.status, "open"))), hint: "Partners quoting", show: can(u.roles, "opportunities") },
    { href: "/admin/work-orders", label: "Awaiting sign-off", value: await n(db.select({ n: count() }).from(schema.workOrders).where(eq(schema.workOrders.status, "evidence_submitted"))), hint: "Evidence submitted", show: can(u.roles, "work_orders") },
    { href: "/admin/partners", label: "Partners to verify", value: await n(db.select({ n: count() }).from(schema.partnerCompanies).where(inArray(schema.partnerCompanies.status, ["submitted", "under_review"]))), hint: "Documents to review", show: can(u.roles, "partners") },
    { href: "/admin/recruitment", label: "New applications", value: await n(db.select({ n: count() }).from(schema.jobApplications).where(eq(schema.jobApplications.stage, "new"))), hint: "Unreviewed", show: can(u.roles, "recruitment") },
    { href: "/admin/payments", label: "Pending payments", value: await n(db.select({ n: count() }).from(schema.payments).where(eq(schema.payments.status, "pending"))), hint: "Waiting on M-Pesa", show: can(u.roles, "payments") },
    { href: "/admin/payouts", label: "Payouts to approve", value: await n(db.select({ n: count() }).from(schema.payouts).where(eq(schema.payouts.status, "pending"))), hint: "Signed-off jobs", show: can(u.roles, "payouts") },
    { href: "/admin/complaints", label: "Open complaints", value: await n(db.select({ n: count() }).from(schema.complaints).where(eq(schema.complaints.status, "open"))), hint: "Need a response", show: can(u.roles, "complaints") },
    { href: "/admin/support", label: "New messages", value: await n(db.select({ n: count() }).from(schema.contactMessages).where(eq(schema.contactMessages.status, "new"))), hint: "Contact form", show: can(u.roles, "support") },
  ];
  const shown = tiles.filter((t) => t.show);
  const busy = shown.filter((t) => t.value > 0);
  const clear = shown.filter((t) => t.value === 0);
  const missing = can(u.roles, "settings") ? missingRequired((await getBusiness()).values).length : 0;
  return (
    <>
      <PageHead eyebrow="Dashboard" title="Today's queue">
        Work waiting on your team. Every figure here is a live count from operations; nothing is estimated.
      </PageHead>
      {process.env.APP_ENV !== "production" && (
        <p className="mb-6 rounded-[14px] border border-dashed border-navy/40 bg-sky/20 px-4 py-3 text-sm">
          <span className="font-semibold">Preview:</span> database is {dbKind() === "pglite" ? "embedded PGlite with demo data" : "PostgreSQL"}; payments run through the M-Pesa simulator until Daraja credentials are set.
        </p>
      )}
      {missing > 0 && (
        <Link href="/admin/settings" className="mb-6 block rounded-[14px] border border-dashed border-danger/50 bg-danger/5 px-4 py-3 text-sm hover:bg-danger/10">
          <span className="font-semibold">{missing} business detail{missing === 1 ? "" : "s"} still needed before launch.</span> Add them in Settings →
        </Link>
      )}
      {shown.length ? (
        <>
          {busy.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {busy.map((t) => (
                <Link key={t.href} href={t.href} className="rounded-[20px] bg-paper p-5 ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-soft)]">
                  <p className="text-sm text-ink-soft">{t.label}</p>
                  <p className="display mt-2 text-[2.6rem] leading-none">{t.value}</p>
                  <p className="mt-2 text-xs text-ink-soft">{t.hint}</p>
                </Link>
              ))}
            </div>
          ) : (
            <p className="rounded-[20px] bg-paper p-6 ring-1 ring-line"><span className="font-semibold">Nothing waiting.</span> <span className="text-ink-soft">Every queue is clear.</span></p>
          )}
          {clear.length > 0 && busy.length > 0 && (
            <p className="mt-5 flex flex-wrap items-center gap-x-1 gap-y-2 text-sm text-ink-soft">
              <span className="mr-1 font-semibold text-ink">All clear:</span>
              {clear.map((t, i) => (
                <span key={t.href}>
                  <Link href={t.href} className="hover:text-ink hover:underline">{t.label}</Link>
                  {i < clear.length - 1 && <span aria-hidden> · </span>}
                </span>
              ))}
            </p>
          )}
        </>
      ) : (
        <p className="text-ink-soft">Use the menu to open your area.</p>
      )}
    </>
  );
}
