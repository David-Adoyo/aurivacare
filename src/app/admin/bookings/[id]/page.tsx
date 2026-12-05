import Link from "next/link";
import type { Metadata } from "next";
import { LetterLinks } from "@/components/app/LetterLinks";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, DL, PageHead, Status, Timeline } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select } from "@/components/app/fields";
import { adminMoveBooking, adminPriceBooking, revealContact } from "@/server/actions/admin";
import { findService } from "@/config/services";
import { formatDate, formatKES, humanise, maskPhone, maskEmail } from "@/lib/format";
import { BOOKING_TRANSITIONS, type BookingStatus } from "@/lib/states";
import { estimateCents } from "@/server/services/commerce";

const CONTRACT_BASE = "/admin/contracts";

export const metadata: Metadata = { title: "Booking · Admin", robots: { index: false } };

export default async function AdminBooking({ params }: { params: Promise<{ id: string }> }) {
  const u = await guard("bookings");
  if (!u) return <Forbidden />;
  const { id } = await params;
  const db = await getDb();
  const [b] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, id));
  if (!b) notFound();
  const history = await db.select().from(schema.statusHistory).where(eq(schema.statusHistory.entityId, b.id)).orderBy(asc(schema.statusHistory.createdAt));
  const fullContact = can(u.roles, "customer_contact", "read");
  const canReveal = can(u.roles, "customer_contact", "reveal");
  const canWrite = can(u.roles, "bookings", "write");
  const next = BOOKING_TRANSITIONS[b.status as BookingStatus] ?? [];
  const indicative = await estimateCents(b.serviceSlug, { bedrooms: b.bedrooms ?? 0, bathrooms: b.bathrooms ?? 0, sizeSqm: b.sizeSqm ?? 0 });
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
                ["Property", [b.propertyType, b.bedrooms != null && `${b.bedrooms} bed`, b.bathrooms != null && `${b.bathrooms} bath`, b.sizeSqm && `${b.sizeSqm} m²`].filter(Boolean).join(" · ")],
                ["When", `${b.date ? formatDate(b.date) : "Flexible"}${b.timeWindow ? ` · ${b.timeWindow}` : ""}`],
                [b.contractId ? "Contract" : "Frequency", b.contractId ? <Link key="c" href={`${CONTRACT_BASE}/${b.contractId}`} className="underline underline-offset-4">Regular cleaning visit</Link> : "One-time"],
                ["On site", b.onsiteName ? `${b.onsiteName}${b.onsitePhone ? `, ${fullContact ? b.onsitePhone : maskPhone(b.onsitePhone)}` : ""}` : b.onsiteConfirmed ? "The customer" : "Not confirmed"],
                ["Add-ons", b.addons.join(", ") || "None"],
                ["Instructions", b.instructions],
                ["Price", formatKES(b.priceCents)],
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
              <p className="mb-4 text-xs text-ink-soft">Rate card suggests {indicative != null ? formatKES(indicative) : "nothing (no rate card set for this service)"}.</p>
              <ActionForm action={adminPriceBooking} className="grid gap-4">
                <input type="hidden" name="id" value={b.id} />
                <Input name="price" label="Price (KES)" required inputMode="decimal" defaultValue={b.priceCents ? String(b.priceCents / 100) : indicative ? String(indicative / 100) : undefined} />
                <Input name="deposit" label="Deposit (KES)" inputMode="decimal" />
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
