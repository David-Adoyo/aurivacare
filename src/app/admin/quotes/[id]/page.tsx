import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, DL, PageHead, Status, Timeline } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Textarea } from "@/components/app/fields";
import { OpportunityForm } from "@/components/app/OpportunityForm";
import { adminQuoteStatus, adminSendQuote } from "@/server/actions/admin";
import { formatDate, formatKES, maskPhone, maskEmail } from "@/lib/format";

export const metadata: Metadata = { title: "Quote request · Admin", robots: { index: false } };

export default async function AdminQuote({ params }: { params: Promise<{ id: string }> }) {
  const u = await guard("quotes");
  if (!u) return <Forbidden />;
  const { id } = await params;
  const db = await getDb();
  const [q] = await db.select().from(schema.quoteRequests).where(eq(schema.quoteRequests.id, id));
  if (!q) notFound();
  const [quotes, history, opps] = await Promise.all([
    db.select().from(schema.quotes).where(eq(schema.quotes.quoteRequestId, q.id)).orderBy(desc(schema.quotes.createdAt)),
    db.select().from(schema.statusHistory).where(eq(schema.statusHistory.entityId, q.id)).orderBy(asc(schema.statusHistory.createdAt)),
    db.select().from(schema.opportunities).where(eq(schema.opportunities.quoteRequestId, q.id)),
  ]);
  const full = can(u.roles, "customer_contact", "read");
  const write = can(u.roles, "quotes", "write");
  const closed = ["accepted", "cancelled", "declined"].includes(q.status);
  return (
    <>
      <PageHead eyebrow={`Quote request ${q.ref}`} title={q.projectType} actions={<Status s={q.status} />} />
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="grid gap-6">
          <Card>
            <CardTitle>Request</CardTitle>
            <DL
              items={[
                ["Organisation", q.organisation],
                ["Contact", full ? `${q.contactName} · ${q.contactPhone} · ${q.contactEmail ?? ""}` : `${maskPhone(q.contactPhone)} · ${maskEmail(q.contactEmail)}`],
                ["Site", full ? `${q.siteAddress}, ${q.area}` : q.area],
                ["Scope", q.scope],
                ["Size", q.siteSize],
                ["Start / deadline", `${q.startDate ?? "—"} → ${q.deadline ?? "—"}`],
                ["Access", q.accessHours],
                ["Requirements", q.requirements.join(", ") || "None"],
                ["Budget", formatKES(q.budgetCents)],
                ["KRA PIN", q.buyerKraPin],
              ]}
            />
          </Card>
          <Card>
            <CardTitle>Quotes sent</CardTitle>
            {quotes.length ? (
              <ul className="grid gap-2 text-sm">
                {quotes.map((x) => (
                  <li key={x.id} className="flex justify-between gap-3"><span>{formatKES(x.amountCents)} · valid to {formatDate(x.validUntil)}</span><Status s={x.status} /></li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-soft">None yet.</p>}
          </Card>
          {can(u.roles, "opportunities", "write") && !closed && (
            <Card>
              <CardTitle>Source from partners</CardTitle>
              {opps.length ? (
                <ul className="mb-5 grid gap-1 text-sm">{opps.map((o) => <li key={o.id}><Link className="underline" href={`/admin/opportunities/${o.id}`}>{o.ref}</Link> · <Status s={o.status} /></li>)}</ul>
              ) : null}
              <OpportunityForm defaults={{ quoteRequestId: q.id, serviceSlug: q.serviceSlug ?? undefined, area: q.area, size: q.siteSize ?? undefined, startDate: q.startDate ?? undefined }} />
            </Card>
          )}
        </div>
        <div className="grid h-fit gap-6">
          {write && !closed && (
            <Card>
              <CardTitle>Send quote to customer</CardTitle>
              <ActionForm action={adminSendQuote} className="grid gap-4">
                <input type="hidden" name="id" value={q.id} />
                <div className="grid grid-cols-2 gap-4">
                  <Input name="amount" label="Amount (KES)" required inputMode="decimal" />
                  <Input name="deposit" label="Deposit (KES)" inputMode="decimal" />
                </div>
                <Textarea name="scope" label="Scope" required />
                <Textarea name="exclusions" label="Exclusions" rows={2} />
                <Input name="validUntil" type="date" label="Valid until" required />
                <SubmitButton className="btn btn-lime">Send quote</SubmitButton>
              </ActionForm>
              {q.status === "submitted" && (
                <ActionForm action={adminQuoteStatus} className="mt-3">
                  <input type="hidden" name="id" value={q.id} />
                  <SubmitButton className="btn btn-ghost w-full !min-h-11 text-sm" name="to" value="under_review">Mark under review</SubmitButton>
                </ActionForm>
              )}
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
