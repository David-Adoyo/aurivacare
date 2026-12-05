import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, DL, PageHead, Pill, Status, Table, Timeline } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { adminAward, adminOpportunityStatus } from "@/server/actions/admin";
import { BADGE_LABELS, isEligible, validBadges } from "@/server/services/partners";
import { findService } from "@/config/services";
import { formatDate, formatKES } from "@/lib/format";
import { OPPORTUNITY_TRANSITIONS } from "@/lib/states";

export const metadata: Metadata = { title: "Opportunity · Admin", robots: { index: false } };

export default async function AdminOpportunity({ params }: { params: Promise<{ id: string }> }) {
  const u = await guard("opportunities");
  if (!u) return <Forbidden />;
  const { id } = await params;
  const db = await getDb();
  const [o] = await db.select().from(schema.opportunities).where(eq(schema.opportunities.id, id));
  if (!o) notFound();
  const [quotes, history, [wo]] = await Promise.all([
    db.select({ q: schema.partnerQuotations, p: schema.partnerCompanies }).from(schema.partnerQuotations).innerJoin(schema.partnerCompanies, eq(schema.partnerCompanies.id, schema.partnerQuotations.partnerId)).where(eq(schema.partnerQuotations.opportunityId, o.id)).orderBy(asc(schema.partnerQuotations.priceCents)),
    db.select().from(schema.statusHistory).where(eq(schema.statusHistory.entityId, o.id)).orderBy(asc(schema.statusHistory.createdAt)),
    db.select().from(schema.workOrders).where(eq(schema.workOrders.opportunityId, o.id)),
  ]);
  const enriched = await Promise.all(quotes.map(async (r) => ({ ...r, badges: await validBadges(r.p.id), eligible: await isEligible(r.p, { ...o, status: "open" }) })));
  const approve = can(u.roles, "opportunities", "approve");
  const canAward = approve && ["open", "closed"].includes(o.status);
  return (
    <>
      <PageHead eyebrow={`Opportunity ${o.ref}`} title={`${findService(o.serviceSlug)?.service.name ?? o.serviceSlug} · ${o.area}`} actions={<Status s={o.status} />} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-6">
          <Card>
            <CardTitle>Partner quotations ({quotes.length})</CardTitle>
            <Table
              empty="No quotations yet."
              head={["Partner", "Price", "Duration", "Staffing", "Badges", "Status", ""]}
              rows={enriched.map(({ q, p, badges, eligible }) => [
                <Link key="p" href={`/admin/partners/${p.id}`} className="font-semibold hover:underline">{p.name}</Link>,
                formatKES(q.priceCents),
                q.durationDays ? `${q.durationDays} d` : "—",
                q.staffing,
                <span key="b" className="flex flex-wrap gap-1">{badges.map((b) => <Pill key={b} tone="success">{BADGE_LABELS[b] ?? b}</Pill>)}</span>,
                <Status key="s" s={q.status} />,
                canAward && q.status === "submitted" ? (
                  eligible ? (
                    <ActionForm key="a" action={adminAward}>
                      <input type="hidden" name="id" value={o.id} />
                      <input type="hidden" name="quotationId" value={q.id} />
                      <SubmitButton className="btn btn-lime !min-h-9 !px-4 text-xs" pendingLabel="Awarding…">Award</SubmitButton>
                    </ActionForm>
                  ) : <span key="a" className="text-xs text-danger">No longer eligible</span>
                ) : null,
              ])}
            />
            {enriched.map(({ q, p }) => (
              <details key={q.id} className="mt-3 rounded-[14px] bg-mist p-3 text-sm">
                <summary className="cursor-pointer font-semibold">{p.name}: scope and method</summary>
                <p className="mt-2"><span className="font-semibold">Scope:</span> {q.scope}</p>
                {q.exclusions && <p className="mt-1"><span className="font-semibold">Exclusions:</span> {q.exclusions}</p>}
                {q.method && <p className="mt-1"><span className="font-semibold">Method:</span> {q.method}</p>}
                <p className="mt-1 text-ink-soft">Valid until {formatDate(q.validUntil)}</p>
              </details>
            ))}
          </Card>
        </div>
        <div className="grid h-fit gap-6">
          <Card>
            <CardTitle>Brief (as partners see it)</CardTitle>
            <p className="mb-4 text-sm">{o.summary}</p>
            <DL items={[["Client type", o.clientType], ["Size", o.size], ["Start", o.startDate], ["Quotes close", formatDate(o.deadline)], ["Budget", o.budgetShared ? formatKES(o.budgetCents) : "Hidden"], ["Badges", o.requiredBadges.map((b) => BADGE_LABELS[b] ?? b).join(", ") || "None"]]} />
            {wo && <Link href={`/admin/work-orders/${wo.id}`} className="btn btn-ink mt-5 !min-h-11 text-sm">Work order {wo.ref}</Link>}
          </Card>
          {can(u.roles, "opportunities", "write") && (OPPORTUNITY_TRANSITIONS[o.status] ?? []).filter((s) => s !== "awarded").length > 0 && (
            <Card>
              <CardTitle>Status</CardTitle>
              <ActionForm action={adminOpportunityStatus} className="flex flex-wrap gap-2">
                <input type="hidden" name="id" value={o.id} />
                {(OPPORTUNITY_TRANSITIONS[o.status] ?? []).filter((s) => s !== "awarded").map((s) => (
                  <SubmitButton key={s} className="btn btn-ghost !min-h-10 text-sm" name="to" value={s}>{s === "open" ? "Re-open" : s === "closed" ? "Close quoting" : "Cancel"}</SubmitButton>
                ))}
              </ActionForm>
            </Card>
          )}
          <Card>
            <CardTitle>History</CardTitle>
            <Timeline items={history.map((h) => ({ at: h.createdAt, to: h.toStatus, from: h.fromStatus, note: h.note }))} />
          </Card>
        </div>
      </div>
    </>
  );
}
