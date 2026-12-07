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
import { OpportunityForm } from "@/components/app/OpportunityForm";
import { adminQuoteStatus, adminSendQuote } from "@/server/actions/admin";
import { formatDate, formatKES, maskPhone, maskEmail, todayNairobi } from "@/lib/format";
import { QuoteBuilder } from "@/components/app/QuoteBuilder";
import { LetterLinks } from "@/components/app/LetterLinks";
import { getBusiness } from "@/server/business";
import { vatRate } from "@/server/services/commerce";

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
  const b = await getBusiness();
  const validDays = Number(b.values.QUOTE_VALID_DAYS) > 0 ? Number(b.values.QUOTE_VALID_DAYS) : 30;
  return (
    <>
      <PageHead eyebrow={`Quote request ${q.ref}`} title={q.projectType} actions={<Status s={q.status} />} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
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
                  <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-mist px-3 py-2.5">
                    <span>
                      <span className="font-semibold">{x.number ?? "Quote"}</span> · {formatKES(x.amountCents)} · valid to {formatDate(x.validUntil)}
                    </span>
                    <span className="flex items-center gap-3">
                      <Link className="text-sm font-semibold underline underline-offset-4" href={`/documents/quotation/${x.id}`} target="_blank">Quotation PDF</Link>
                      <Status s={x.status} />
                    </span>
                  </li>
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
              <CardTitle>Build quotation</CardTitle>
              <p className="-mt-2 mb-4 text-sm text-ink-soft">The customer gets a branded quotation to view, download and accept. A new quotation replaces any open one.</p>
              <ActionForm action={adminSendQuote}>
                <input type="hidden" name="id" value={q.id} />
                <QuoteBuilder vatRate={await vatRate()} validUntil={todayNairobi(validDays)} firstLine={q.projectType} paymentTerms={b.str("DEPOSIT_POLICY") ?? undefined} depositPercent={b.depositPercent()} />
              </ActionForm>
              {q.status === "submitted" && (
                <ActionForm action={adminQuoteStatus} className="mt-3">
                  <input type="hidden" name="id" value={q.id} />
                  <SubmitButton className="btn btn-ghost w-full !min-h-11 text-sm" name="to" value="under_review">Mark under review</SubmitButton>
                </ActionForm>
              )}
            </Card>
          )}
          <LetterLinks context="quote" recordId={q.id} roles={u.roles} />
          <Card>
            <CardTitle>History</CardTitle>
            <Timeline items={history.map((h) => ({ at: h.createdAt, to: h.toStatus, from: h.fromStatus, note: h.note }))} />
          </Card>
        </div>
      </div>
    </>
  );
}
