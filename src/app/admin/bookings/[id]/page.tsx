import Link from "next/link";
import type { Metadata } from "next";
import { LetterLinks } from "@/components/app/LetterLinks";
import { notFound } from "next/navigation";
import { and, asc, eq, ne } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, DL, PageHead, Status, Timeline } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select } from "@/components/app/fields";
import { adminAutoAssign, adminMoveBooking, adminPriceBooking, revealContact } from "@/server/actions/admin";
import { findService } from "@/config/services";
import { formatDate, formatKES, humanise, maskPhone, maskEmail } from "@/lib/format";
import { BOOKING_TRANSITIONS, type BookingStatus } from "@/lib/states";
import { priceJob, type Condition } from "@/lib/pricing";
import { getPricing } from "@/server/pricing";
import { getBusiness } from "@/server/business";
import { PriceBreakdown } from "@/components/app/PriceBreakdown";

const CONTRACT_BASE = "/admin/contracts";

export const metadata: Metadata = { title: "Booking · Admin", robots: { index: false } };

export default async function AdminBooking({ params }: { params: Promise<{ id: string }> }) {
  const u = await guard("bookings");
  if (!u) return <Forbidden />;
  const { id } = await params;
  const db = await getDb();
  const [b] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, id));
  if (!b) notFound();
  const depositPct = (await getBusiness()).depositPercent();
  const history = await db.select().from(schema.statusHistory).where(eq(schema.statusHistory.entityId, b.id)).orderBy(asc(schema.statusHistory.createdAt));
  const fullContact = can(u.roles, "customer_contact", "read");
  const canReveal = can(u.roles, "customer_contact", "reveal");
  const canWrite = can(u.roles, "bookings", "write");
  const next = BOOKING_TRANSITIONS[b.status as BookingStatus] ?? [];
  const canSchedule = can(u.roles, "scheduling", "write");
  const crew = await db
    .select({ s: schema.shifts, no: schema.employees.employeeNo, name: schema.users.name })
    .from(schema.shifts)
    .innerJoin(schema.employees, eq(schema.employees.id, schema.shifts.employeeId))
    .innerJoin(schema.users, eq(schema.users.id, schema.employees.userId))
    .where(and(eq(schema.shifts.bookingId, b.id), ne(schema.shifts.status, "cancelled")))
    .orderBy(asc(schema.shifts.date), asc(schema.shifts.start));
  // Today's rules applied to this booking (the stored breakdown is what the customer saw).
  const current = priceJob(await getPricing(), {
    serviceSlug: b.serviceSlug, propertyType: b.propertyType, bedrooms: b.bedrooms, bathrooms: b.bathrooms, sizeSqm: b.sizeSqm, seats: b.seats,
    condition: (b.condition as Condition | null) ?? "normal", empty: b.emptyProperty, addons: b.addons, area: b.area, date: b.date,
  });
  const shown = b.priceBreakdown ?? current;
  const indicative = current ? current.totalKes * 100 : null;
  return (
    <>
      <PageHead eyebrow={`Booking ${b.ref}`} title={findService(b.serviceSlug)?.service.name ?? humanise(b.serviceSlug)} actions={<Status s={b.status} />} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid gap-6">
          <Card>
            <CardTitle>Job</CardTitle>
            <DL
              items={[
                ["Area", b.area],
                ["Address", fullContact ? b.address : "Hidden for your role"],
                ["Property", [b.propertyType, b.bedrooms != null && `${b.bedrooms} bed`, b.bathrooms != null && `${b.bathrooms} bath`, b.sizeSqm && `${b.sizeSqm} m²`, b.seats && `${b.seats} seats`, b.condition && b.condition !== "normal" && `${b.condition} condition`, b.emptyProperty && "empty"].filter(Boolean).join(" · ")],
                ["When", `${b.date ? formatDate(b.date) : "Flexible"}${b.timeWindow ? ` · ${b.timeWindow}` : ""}`],
                [b.contractId ? "Contract" : "Frequency", b.contractId ? <Link key="c" href={`${CONTRACT_BASE}/${b.contractId}`} className="underline underline-offset-4">Regular cleaning visit</Link> : "One-time"],
                ["On site", b.onsiteName ? `${b.onsiteName}${b.onsitePhone ? `, ${fullContact ? b.onsitePhone : maskPhone(b.onsitePhone)}` : ""}` : b.onsiteConfirmed ? "The customer" : "Not confirmed"],
                ["Add-ons", b.addons.join(", ") || "None"],
                ["Instructions", b.instructions],
                ["Price", `${formatKES(b.priceCents)}${b.priceSource === "instant" ? " (instant price)" : b.priceSource === "estimate" ? " (estimate, not yet confirmed)" : b.priceSource === "staff" ? " (set by staff)" : ""}`],
                ["Deposit", formatKES(b.depositCents)],
              ]}
            />
          </Card>
          <Card>
            <CardTitle>Customer</CardTitle>
            <DL items={[["Name", fullContact ? b.contactName : `${b.contactName.slice(0, 1)}.`], ["Phone", fullContact ? b.contactPhone : maskPhone(b.contactPhone)], ["Email", fullContact ? b.contactEmail : maskEmail(b.contactEmail)]]} />
            {!fullContact && canReveal && (
              <ActionForm action={revealContact} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <input type="hidden" name="id" value={b.id} />
                <Input name="reason" label="Reason for revealing (logged)" required />
                <SubmitButton className="btn btn-ghost !min-h-11 text-sm">Reveal contact</SubmitButton>
              </ActionForm>
            )}
          </Card>
        </div>
        <div className="grid h-fit gap-6">
          {canWrite && ["submitted", "under_review", "quoted"].includes(b.status) && (
            <Card>
              <CardTitle>Confirm price</CardTitle>
              {shown ? (
                <div className="mb-4 rounded-[14px] bg-mist p-4">
                  <p className="label mb-2 text-ink-soft">{b.priceBreakdown ? "Price worked out at booking" : "Suggested by pricing rules"}</p>
                  <PriceBreakdown p={shown} />
                  {b.priceBreakdown && current && current.totalKes !== b.priceBreakdown.totalKes && (
                    <p className="mt-2 text-xs text-ink-soft">With today&apos;s pricing rules: {formatKES(current.totalKes * 100)}.</p>
                  )}
                </div>
              ) : (
                <p className="mb-4 text-xs text-ink-soft">This service has no pricing rule; set the price from the details. Rules are in Admin → Pricing.</p>
              )}
              <ActionForm action={adminPriceBooking} className="grid gap-4">
                <input type="hidden" name="id" value={b.id} />
                <Input name="price" label="Price (KES)" required inputMode="decimal" defaultValue={b.priceCents ? String(b.priceCents / 100) : indicative ? String(indicative / 100) : undefined} />
                <Input name="deposit" label="Deposit (KES)" inputMode="decimal" note={depositPct ? `blank = ${depositPct}%` : "optional"} hint={depositPct ? `Leave blank for the standard ${depositPct}% deposit, worked out from the price. Enter 0 for no deposit.` : undefined} />
                <SubmitButton className="btn btn-lime">Send price to customer</SubmitButton>
              </ActionForm>
            </Card>
          )}
          {canWrite && next.length > 0 && (
            <Card>
              <CardTitle>Move booking</CardTitle>
              <ActionForm action={adminMoveBooking} className="grid gap-4">
                <input type="hidden" name="id" value={b.id} />
                <Select name="to" label="New status" required options={next.map((s) => ({ value: s, label: humanise(s) }))} />
                <Input name="note" label="Note" />
                <SubmitButton>Update</SubmitButton>
              </ActionForm>
            </Card>
          )}
          <Card>
            <CardTitle>Cleaners</CardTitle>
            {crew.length ? (
              <ul className="grid gap-2 text-sm">
                {crew.map(({ s, no, name }) => (
                  <li key={s.id} className="flex items-center justify-between gap-3">
                    <Link href={`/admin/scheduler/${s.id}`} className="font-semibold underline underline-offset-4">{name ?? no}</Link>
                    <span className="text-ink-soft">{formatDate(s.date)} · {s.start}–{s.end}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">
                {["accepted", "rescheduled", "scheduled"].includes(b.status)
                  ? b.depositCents ? "Assigned automatically as soon as the deposit is paid." : "Not assigned yet."
                  : ["submitted", "under_review", "quoted"].includes(b.status) ? "Assigned automatically once the customer accepts and pays the deposit." : "No cleaners on this job."}
              </p>
            )}
            {canSchedule && !crew.length && ["accepted", "rescheduled", "scheduled"].includes(b.status) && (
              <ActionForm action={adminAutoAssign} className="mt-4">
                <input type="hidden" name="id" value={b.id} />
                <SubmitButton className="btn btn-ghost !min-h-11 text-sm">Find a free cleaner now</SubmitButton>
              </ActionForm>
            )}
          </Card>
          <LetterLinks context="booking" recordId={b.id} roles={u.roles} />
          <Card>
            <CardTitle>History</CardTitle>
            <Timeline items={history.map((h) => ({ at: h.createdAt, to: h.toStatus, from: h.fromStatus, note: h.note }))} />
          </Card>
        </div>
      </div>
    </>
  );
}
