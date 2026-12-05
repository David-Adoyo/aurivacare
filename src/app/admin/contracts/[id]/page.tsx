import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, DL, PageHead, Status, Table, Timeline } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Checks, Input, Select, Textarea } from "@/components/app/fields";
import { adminContractBill, adminContractStatus, adminContractVisits, adminOfferContract } from "@/server/actions/admin";
import { findService } from "@/config/services";
import { formatDate, formatKES, maskPhone, todayNairobi } from "@/lib/format";
import { TIME_WINDOWS } from "@/lib/schemas";
import { priceContractVisit } from "@/lib/pricing";
import { getPricing } from "@/server/pricing";
import { CONTRACT_FREQUENCIES, CONTRACT_STATUS_LABEL, CONTRACT_TERMS, WEEKDAYS, accessLabel, frequencyOf, monthlyFromVisit } from "@/lib/contracts";

export const metadata: Metadata = { title: "Contract · Admin", robots: { index: false } };

const tone = (s: string) => (s === "requested" ? "submitted" : s === "offered" ? "quoted" : s);

export default async function AdminContract({ params }: { params: Promise<{ id: string }> }) {
  const u = await guard("contracts");
  if (!u) return <Forbidden />;
  const { id } = await params;
  const db = await getDb();
  const [c] = await db.select().from(schema.cleaningContracts).where(eq(schema.cleaningContracts.id, id));
  if (!c) notFound();
  const [visits, invoices, history] = await Promise.all([
    db.select().from(schema.bookings).where(eq(schema.bookings.contractId, c.id)).orderBy(desc(schema.bookings.date)).limit(60),
    db.select().from(schema.invoices).where(eq(schema.invoices.contractId, c.id)).orderBy(desc(schema.invoices.issuedAt)),
    db.select().from(schema.statusHistory).where(and(eq(schema.statusHistory.entity, "contract"), eq(schema.statusHistory.entityId, c.id))).orderBy(asc(schema.statusHistory.createdAt)),
  ]);
  const write = can(u.roles, "contracts", "write");
  const bill = can(u.roles, "invoices", "write");
  const contact = can(u.roles, "customer_contact", "read");
  const phone = (p: string | null) => (p ? (contact ? p : maskPhone(p)) : null);
  const service = findService(c.serviceSlug)?.service.name ?? c.serviceSlug;
  const suggested = priceContractVisit(await getPricing(), {
    serviceSlug: c.serviceSlug, propertyType: c.propertyType, bedrooms: c.bedrooms, bathrooms: c.bathrooms, sizeSqm: c.sizeSqm, area: c.area, frequency: c.frequency,
  });
  const today = todayNairobi(0);
  const nextMonth = (() => {
    const d = new Date(`${today}T00:00:00Z`);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString().slice(0, 7);
  })();
  const upcoming = visits.filter((v) => v.date && v.date >= today && v.status !== "cancelled").length;

  return (
    <>
      <PageHead
        eyebrow={<Link href="/admin/contracts" className="underline underline-offset-4">Cleaning contracts</Link>}
        title={`${c.organisation ?? c.contactName} · ${service}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {c.number && c.status !== "requested" && <Link href={`/documents/contract/${c.id}`} target="_blank" className="btn btn-ghost !min-h-10 text-sm">Contract PDF</Link>}
            <Status s={tone(c.status)} label={CONTRACT_STATUS_LABEL[c.status]} />
          </div>
        }
      >
        {c.number ?? c.ref} · requested {formatDate(c.createdAt)}
      </PageHead>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="grid h-fit gap-6">
          <Card>
            <CardTitle>Request</CardTitle>
            <DL
              items={[
                ["Customer", `${c.contactName}${c.organisation ? `, ${c.organisation}` : ""}`],
                ["Phone", phone(c.contactPhone)],
                ["Email", contact ? c.contactEmail : c.contactEmail ? "Hidden" : null],
                ["Address", `${c.address}, ${c.area}`],
                ["Property", `${c.propertyType}${c.bedrooms != null ? ` · ${c.bedrooms} rooms` : ""}${c.bathrooms != null ? ` · ${c.bathrooms} bathrooms` : ""}${c.sizeSqm ? ` · ${c.sizeSqm} m²` : ""}`],
                ["How often", `${frequencyOf(c.frequency)?.label ?? c.frequency}${c.visitDays.length ? ` · ${c.visitDays.join(", ")}` : ""}`],
                ["Time window", c.timeWindow],
                ["Term", `${c.termMonths} months${c.startDate ? ` from ${formatDate(c.startDate)} to ${c.endDate ? formatDate(c.endDate) : "—"}` : ""}`],
                ["Access", `${accessLabel(c.access)}${c.onsiteName ? `: ${c.onsiteName}, ${phone(c.onsitePhone)}` : ""}`],
                ["Customer notes", c.customerNotes],
                ["Price", c.visitCents ? `${formatKES(c.visitCents)} per visit · about ${formatKES(c.monthlyCents)} a month` : "Not priced yet"],
                ["Scope", c.scope],
                ["Accepted", c.acceptedAt ? `${formatDate(c.acceptedAt)} by ${c.acceptedName}` : null],
                ["Ended", c.endedReason],
              ]}
            />
          </Card>

          {["active", "paused", "ended", "cancelled"].includes(c.status) && (
            <Card>
              <CardTitle>Visits {upcoming > 0 && <span className="ml-2 text-sm font-normal text-ink-soft">{upcoming} upcoming</span>}</CardTitle>
              <Table
                empty="No visits scheduled yet."
                head={["Date", "Reference", "Price", "Status"]}
                rows={visits.map((v) => [
                  v.date ? formatDate(v.date) : "—",
                  <Link key="r" href={`/admin/bookings/${v.id}`} className="font-semibold hover:underline">{v.ref}</Link>,
                  formatKES(v.priceCents),
                  <Status key="s" s={v.status} />,
                ])}
              />
            </Card>
          )}

          {invoices.length > 0 && (
            <Card>
              <CardTitle>Monthly invoices</CardTitle>
              <Table
                head={["Number", "Month", "Total", "Paid", "Status"]}
                rows={invoices.map((i) => [
                  <Link key="n" href={`/documents/invoice/${i.id}`} target="_blank" className="font-semibold hover:underline">{i.number}</Link>,
                  i.billingMonth ?? "—",
                  formatKES(i.totalCents),
                  formatKES(i.paidCents),
                  <Status key="s" s={i.status} />,
                ])}
              />
            </Card>
          )}

          <Card>
            <CardTitle>History</CardTitle>
            <Timeline items={history.map((h) => ({ at: h.createdAt, to: CONTRACT_STATUS_LABEL[h.toStatus] ?? h.toStatus, from: h.fromStatus ? CONTRACT_STATUS_LABEL[h.fromStatus] ?? h.fromStatus : null, note: h.note }))} />
          </Card>
        </div>

        <div className="grid h-fit gap-6">
          {write && ["requested", "offered"].includes(c.status) && (
            <Card>
              <CardTitle>{c.status === "offered" ? "Update and resend the contract" : "Price and send the contract"}</CardTitle>
              <ActionForm action={adminOfferContract} className="grid gap-4">
                <input type="hidden" name="contractId" value={c.id} />
                {suggested && (
                  <p className="rounded-[14px] bg-mist px-4 py-3 text-sm">
                    Pricing rules suggest <span className="font-semibold">{formatKES(suggested.visitKes * 100)} per visit</span>: one-time price {formatKES(suggested.oneTimeKes * 100)}
                    {suggested.discountPct ? ` less ${suggested.discountPct}% for ${frequencyOf(c.frequency)?.label.toLowerCase() ?? "this frequency"}` : ""}. Team of {suggested.team}, about {suggested.durationHours} h.
                  </p>
                )}
                <Input name="visitPrice" label="Price per visit (KES)" required inputMode="decimal" defaultValue={c.visitCents ? String(c.visitCents / 100) : suggested ? String(suggested.visitKes) : undefined} />
                <Select name="frequency" label="How often" required defaultValue={c.frequency} options={CONTRACT_FREQUENCIES.map(({ value, label }) => ({ value, label }))} />
                <Checks name="visitDays" label="Visit days" options={[...WEEKDAYS]} defaultValues={c.visitDays} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Select name="timeWindow" label="Time window" defaultValue={c.timeWindow ?? undefined} options={[...TIME_WINDOWS]} />
                  <Select name="termMonths" label="Term" required defaultValue={String(c.termMonths)} options={[...CONTRACT_TERMS]} />
                </div>
                <Input name="startDate" type="date" label="Start date" required defaultValue={c.startDate ?? undefined} min={today} />
                <Textarea name="scope" label="Each visit includes" required rows={4} defaultValue={c.scope ?? undefined} placeholder="e.g. All rooms dusted and vacuumed, floors mopped, kitchen surfaces and bathroom cleaned, bins emptied." />
                <Textarea name="extraTerms" label="Extra terms for this contract (optional)" rows={3} defaultValue={c.extraTerms ?? undefined} hint="Added after the standard contract terms from Settings." />
                {c.visitCents && <p className="text-xs text-ink-soft">At the current price that is about {formatKES(monthlyFromVisit(c.visitCents, c.frequency))} a month.</p>}
                <SubmitButton>{c.status === "offered" ? "Resend contract" : "Send contract to customer"}</SubmitButton>
              </ActionForm>
            </Card>
          )}

          {write && c.status === "active" && (
            <Card>
              <CardTitle>Schedule visits</CardTitle>
              <p className="-mt-2 mb-4 text-sm text-ink-soft">Creates a booking for each visit day in the period, at {formatKES(c.visitCents)}. Days already scheduled are skipped.</p>
              <ActionForm action={adminContractVisits} className="grid gap-4 sm:grid-cols-2">
                <input type="hidden" name="contractId" value={c.id} />
                <Input name="from" type="date" label="From" required defaultValue={c.startDate && c.startDate > today ? c.startDate : today} />
                <Select name="weeks" label="For" required defaultValue="4" options={["1", "2", "4", "6", "8"].map((w) => ({ value: w, label: `${w} week${w === "1" ? "" : "s"}` }))} />
                <SubmitButton className="btn btn-ink sm:col-span-2">Schedule visits</SubmitButton>
              </ActionForm>
            </Card>
          )}

          {bill && ["active", "paused", "ended"].includes(c.status) && (
            <Card>
              <CardTitle>Invoice a month</CardTitle>
              <p className="-mt-2 mb-4 text-sm text-ink-soft">One invoice for the visits scheduled in the month. Each month can be invoiced once.</p>
              <ActionForm action={adminContractBill} className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                <input type="hidden" name="contractId" value={c.id} />
                <Input name="month" type="month" label="Month" required defaultValue={c.startDate && c.startDate.slice(0, 7) > nextMonth ? c.startDate.slice(0, 7) : nextMonth} />
                <SubmitButton>Issue invoice</SubmitButton>
              </ActionForm>
            </Card>
          )}

          {write && ["requested", "offered", "active", "paused"].includes(c.status) && (
            <Card>
              <CardTitle>Change status</CardTitle>
              <ActionForm action={adminContractStatus} className="grid gap-4">
                <input type="hidden" name="contractId" value={c.id} />
                <Select
                  name="to"
                  label="Move to"
                  required
                  options={(
                    { requested: ["cancelled"], offered: ["requested", "cancelled"], active: ["paused", "ended", "cancelled"], paused: ["active", "ended", "cancelled"] } as Record<string, string[]>
                  )[c.status].map((s) => ({ value: s, label: s === "requested" ? "Withdraw the offer to edit it" : s === "active" ? "Resume" : CONTRACT_STATUS_LABEL[s] }))}
                />
                <Input name="reason" label="Reason or note" hint="Required to cancel or end. Shared with the customer." />
                <p className="text-xs text-ink-soft">Pausing, ending or cancelling also cancels scheduled visits from today onward.</p>
                <SubmitButton className="btn btn-ghost">Update contract</SubmitButton>
              </ActionForm>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
