import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/server/auth/session";
import { BADGE_LABELS, opportunityForPartner, partnerForUser } from "@/server/services/partners";
import { Card, CardTitle, DL, PageHead, Pill, Status } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Textarea } from "@/components/app/fields";
import { quoteAction, withdrawAction } from "@/server/actions/partner";
import { formatDate, formatKES, todayNairobi } from "@/lib/format";

export const metadata: Metadata = { title: "Opportunity", robots: { index: false } };

export default async function OpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireRole("partner", "/partners/app");
  const p = await partnerForUser(u.id);
  if (!p) notFound();
  const { id } = await params;
  const r = await opportunityForPartner(p.id, id);
  if (!r) notFound();
  const { opportunity: o, myQuote, awardedToMe, awardedToOther, client, workOrder } = r;
  const open = o.status === "open" && o.deadline >= todayNairobi();
  return (
    <>
      <PageHead eyebrow={`Opportunity ${o.ref}`} title={`${o.serviceName} · ${o.area}`} actions={<Status s={awardedToMe ? "awarded" : o.status} label={awardedToMe ? "Awarded to you" : undefined} />} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="grid gap-6">
          <Card>
            <CardTitle>Brief</CardTitle>
            <p className="mb-5 text-[0.95rem]">{o.summary}</p>
            <DL
              items={[
                ["Client type", o.clientType],
                ["Area", o.area],
                ["Size", o.size],
                ["Start", o.startDate ? formatDate(o.startDate) : "To be agreed"],
                ["Quotes close", formatDate(o.deadline)],
                ["Budget", o.budgetCents != null ? formatKES(o.budgetCents) : "Not shared"],
                ["Required badges", o.requiredBadges.length ? <span key="b" className="flex flex-wrap gap-1">{o.requiredBadges.map((b) => <Pill key={b}>{BADGE_LABELS[b] ?? b}</Pill>)}</span> : "None"],
              ]}
            />
          </Card>
          {awardedToMe && client ? (
            <Card className="!bg-navy text-paper on-dark ring-0">
              <p className="label text-lime">Client details (shared after award)</p>
              <div className="mt-4 grid gap-1 text-sm">
                {client.organisation && <p className="font-semibold">{client.organisation}</p>}
                <p>{client.name} · {client.phone}</p>
                <p>{client.address}</p>
              </div>
              {workOrder && <Link href={`/partners/app/work-orders/${workOrder.id}`} className="btn btn-lime mt-5 !min-h-11">Open work order {workOrder.ref}</Link>}
            </Card>
          ) : (
            <p className="rounded-[14px] bg-mist px-4 py-3 text-sm text-ink-soft">Client identity and the exact address are shared only with the partner AUVIRA CARE awards this job to.</p>
          )}
          {awardedToOther && <p className="rounded-[14px] bg-mist px-4 py-3 text-sm">This opportunity was awarded to another partner. Thank you for quoting.</p>}
        </div>
        <Card className="h-fit">
          <CardTitle action={myQuote && <Status s={myQuote.status} />}>Your quotation</CardTitle>
          {open && (!myQuote || myQuote.status === "submitted" || myQuote.status === "withdrawn") ? (
            <>
              <ActionForm action={quoteAction} className="grid gap-4">
                <input type="hidden" name="opportunityId" value={o.id} />
                <Input name="priceKes" label="Price (KES, all-inclusive)" required inputMode="decimal" defaultValue={myQuote ? String(myQuote.priceCents / 100) : undefined} />
                <Textarea name="scope" label="Scope" required defaultValue={myQuote?.scope} />
                <Textarea name="exclusions" label="Exclusions" rows={2} defaultValue={myQuote?.exclusions ?? undefined} />
                <div className="grid grid-cols-2 gap-4">
                  <Input name="durationDays" label="Duration (days)" required inputMode="numeric" defaultValue={myQuote?.durationDays ? String(myQuote.durationDays) : undefined} />
                  <Input name="validUntil" type="date" label="Valid until" required min={todayNairobi()} defaultValue={myQuote?.validUntil} />
                </div>
                <Input name="staffing" label="Proposed staffing" required defaultValue={myQuote?.staffing ?? undefined} placeholder="e.g. Supervisor + 6 cleaners" />
                <Textarea name="method" label="Method statement" rows={3} defaultValue={myQuote?.method ?? undefined} />
                <SubmitButton className="btn btn-lime">{myQuote && myQuote.status === "submitted" ? "Update quotation" : "Submit quotation"}</SubmitButton>
              </ActionForm>
              {myQuote?.status === "submitted" && (
                <ActionForm action={withdrawAction} className="mt-3">
                  <input type="hidden" name="opportunityId" value={o.id} />
                  <SubmitButton className="btn btn-ghost w-full !min-h-11 text-sm">Withdraw quotation</SubmitButton>
                </ActionForm>
              )}
            </>
          ) : myQuote ? (
            <DL items={[["Price", formatKES(myQuote.priceCents)], ["Scope", myQuote.scope], ["Valid until", formatDate(myQuote.validUntil)]]} />
          ) : (
            <p className="text-sm text-ink-soft">Quoting is closed for this opportunity.</p>
          )}
        </Card>
      </div>
    </>
  );
}
