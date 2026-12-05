import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { requireRole } from "@/server/auth/session";
import { Card, CardTitle, DL, PageHead, Status, Table, Timeline } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input } from "@/components/app/fields";
import { respondContract } from "@/server/actions/customer";
import { findService } from "@/config/services";
import { formatDate, formatKES } from "@/lib/format";
import { CONTRACT_STATUS_LABEL, accessLabel, frequencyOf } from "@/lib/contracts";
import { getBusiness } from "@/server/business";

export const metadata: Metadata = { title: "Cleaning contract", robots: { index: false } };

export default async function AccountContract({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string; done?: string }> }) {
  const u = await requireRole("customer", "/account");
  const { id } = await params;
  const sp = await searchParams;
  const db = await getDb();
  const [c] = await db.select().from(schema.cleaningContracts).where(and(eq(schema.cleaningContracts.id, id), eq(schema.cleaningContracts.customerId, u.id)));
  if (!c) notFound();
  const b = await getBusiness();
  const [visits, invoices, history] = await Promise.all([
    db.select().from(schema.bookings).where(eq(schema.bookings.contractId, c.id)).orderBy(asc(schema.bookings.date)),
    db.select().from(schema.invoices).where(eq(schema.invoices.contractId, c.id)).orderBy(desc(schema.invoices.issuedAt)),
    db.select().from(schema.statusHistory).where(and(eq(schema.statusHistory.entity, "contract"), eq(schema.statusHistory.entityId, c.id))).orderBy(asc(schema.statusHistory.createdAt)),
  ]);
  const service = findService(c.serviceSlug)?.service.name ?? c.serviceSlug;
  const hasDocument = !!c.number && c.status !== "requested";
  return (
    <>
      {sp.new && (
        <div role="status" className="mb-6 rounded-[20px] bg-lime p-5 sm:p-6">
          <p className="display text-[1.6rem]">Contract request received: {c.ref}</p>
          <p className="mt-1 text-sm">We will prepare your contract with a fixed price per visit and send it here for you to review. Nothing is charged until you accept it.</p>
        </div>
      )}
      {sp.done === "accepted" && c.status === "active" && (
        <div role="status" className="mb-6 rounded-[20px] bg-lime p-5 sm:p-6">
          <p className="display text-[1.6rem]">Contract accepted. Thank you.</p>
          <p className="mt-1 text-sm">Your regular cleaning starts on {c.startDate ? formatDate(c.startDate) : "the agreed date"}. Your visits will appear below once they are scheduled.</p>
        </div>
      )}
      {sp.done === "declined" && (
        <div role="status" className="mb-6 rounded-[20px] bg-mist p-5 sm:p-6">
          <p className="font-semibold">Contract declined.</p>
          <p className="mt-1 text-sm text-ink-soft">Thank you for letting us know. Contact us if you would like a different schedule or price.</p>
        </div>
      )}
      <PageHead eyebrow={`Regular cleaning ${c.number ?? c.ref}`} title={service} actions={<Status s={c.status === "requested" ? "under_review" : c.status === "offered" ? "quoted" : c.status} label={CONTRACT_STATUS_LABEL[c.status]} />} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-6">
          {c.status === "offered" && (
            <Card className="!bg-navy text-paper on-dark ring-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="label text-lime">Your contract · {c.number}</p>
                <Link href={`/documents/contract/${c.id}`} target="_blank" className="text-sm font-semibold text-paper underline underline-offset-4 hover:text-lime">Read the full contract (PDF)</Link>
              </div>
              <p className="display mt-2 text-[2.6rem]">{formatKES(c.visitCents)} <span className="text-[1.1rem] font-normal text-paper/80">per visit</span></p>
              <p className="mt-1 text-sm text-paper/80">About {formatKES(c.monthlyCents)} a month · {frequencyOf(c.frequency)?.label}{c.visitDays.length ? ` (${c.visitDays.join(", ")})` : ""} · {c.termMonths} months from {c.startDate ? formatDate(c.startDate) : "—"}</p>
              {c.scope && <p className="mt-4 text-sm"><span className="font-semibold">Each visit includes:</span> {c.scope}</p>}
              <ActionForm action={respondContract} className="mt-6 grid gap-4">
                <input type="hidden" name="contractId" value={c.id} />
                <Input name="signedName" label="Type your full name to sign" autoComplete="name" defaultValue={u.name ?? ""} />
                <label className="flex items-start gap-3 text-sm">
                  <input type="checkbox" name="agree" className="mt-0.5 size-5 shrink-0 accent-[var(--color-lime)]" />
                  <span>I have read the contract and agree to its terms, including that someone will be on site, or the agreed access arrangement will be in place, for every visit.</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  <SubmitButton className="btn btn-lime" name="decision" value="accept">Accept contract</SubmitButton>
                  <SubmitButton className="btn btn-white" name="decision" value="decline" pendingLabel="Sending…">Decline</SubmitButton>
                </div>
              </ActionForm>
            </Card>
          )}
          {["active", "paused", "ended"].includes(c.status) && (
            <Card>
              <CardTitle action={hasDocument ? <Link href={`/documents/contract/${c.id}`} target="_blank" className="text-sm font-semibold underline underline-offset-4">Contract PDF</Link> : undefined}>Visits</CardTitle>
              <Table
                empty="Your first visits will appear here once they are scheduled."
                head={["Date", "Time", "Reference", "Status"]}
                rows={visits.map((v) => [
                  v.date ? formatDate(v.date) : "—",
                  v.timeWindow ?? "—",
                  <Link key="r" href={`/account/bookings/${v.id}`} className="font-semibold hover:underline">{v.ref}</Link>,
                  <Status key="s" s={v.status} />,
                ])}
              />
            </Card>
          )}
          {invoices.length > 0 && (
            <Card>
              <CardTitle>Monthly invoices</CardTitle>
              <Table
                head={["Number", "Month", "Total", "Status"]}
                rows={invoices.map((i) => [
                  <Link key="n" href={`/account/invoices/${i.id}`} className="font-semibold hover:underline">{i.number}</Link>,
                  i.billingMonth ?? "—",
                  formatKES(i.totalCents),
                  <Status key="s" s={i.status} />,
                ])}
              />
            </Card>
          )}
          <Card>
            <CardTitle>Contract details</CardTitle>
            <DL
              items={[
                ["Organisation", c.organisation],
                ["Address", `${c.address}, ${c.area}`],
                ["Property", `${c.propertyType}${c.bedrooms != null ? ` · ${c.bedrooms} rooms` : ""}${c.bathrooms != null ? ` · ${c.bathrooms} bathrooms` : ""}${c.sizeSqm ? ` · ${c.sizeSqm} m²` : ""}`],
                ["How often", `${frequencyOf(c.frequency)?.label ?? c.frequency}${c.visitDays.length ? ` · ${c.visitDays.join(", ")}` : ""}`],
                ["Time window", c.timeWindow],
                ["Term", `${c.termMonths} months${c.startDate ? `, ${formatDate(c.startDate)} to ${c.endDate ? formatDate(c.endDate) : "—"}` : ""}`],
                ["Access", `${accessLabel(c.access)}${c.onsiteName ? `: ${c.onsiteName}, ${c.onsitePhone}` : ""}`],
                ["Price", c.visitCents ? `${formatKES(c.visitCents)} per visit` : "Being prepared"],
                ["Accepted", c.acceptedAt ? `${formatDate(c.acceptedAt)} by ${c.acceptedName}` : null],
                ["Notes", c.customerNotes],
                ["Ended", c.endedReason],
              ]}
            />
          </Card>
        </div>
        <div className="grid h-fit gap-6">
          <Card>
            <CardTitle>Changes or questions</CardTitle>
            <p className="text-sm text-ink-soft">
              To change days, pause or end the contract, contact us{b.values.CONTRACT_NOTICE_DAYS ? ` with ${b.values.CONTRACT_NOTICE_DAYS} days' notice` : ""}. Quote {c.number ?? c.ref}.
            </p>
            <Link href={`/contact?topic=Booking&ref=${encodeURIComponent(c.number ?? c.ref)}`} className="btn btn-ghost mt-4 !min-h-11">Contact us</Link>
          </Card>
          <Card>
            <CardTitle>History</CardTitle>
            <Timeline items={history.map((h) => ({ at: h.createdAt, to: CONTRACT_STATUS_LABEL[h.toStatus] ?? h.toStatus, from: h.fromStatus ? CONTRACT_STATUS_LABEL[h.fromStatus] ?? h.fromStatus : null, note: h.note }))} />
          </Card>
        </div>
      </div>
    </>
  );
}
