import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { requireRole } from "@/server/auth/session";
import { Card, CardTitle, DL, PageHead, Status, Timeline } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select, Textarea, Checks } from "@/components/app/fields";
import { acceptPrice, cancelMyBooking, leaveReview, raiseComplaint, rescheduleMyBooking } from "@/server/actions/customer";
import { findService } from "@/config/services";
import { formatDate, formatKES, humanise, todayNairobi } from "@/lib/format";
import { TIME_WINDOWS } from "@/lib/schemas";
import { PriceBreakdown } from "@/components/app/PriceBreakdown";
import { T } from "@/components/ui/T";
import { getBusiness } from "@/server/business";
import { PromiseDisclaimer } from "@/components/site/PromiseDisclaimer";

const CONTRACT_BASE = "/account/contracts";

export const metadata: Metadata = { title: "Booking", robots: { index: false } };

export default async function BookingDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const u = await requireRole("customer", "/account");
  const { id } = await params;
  const sp = await searchParams;
  const db = await getDb();
  const [b] = await db.select().from(schema.bookings).where(and(eq(schema.bookings.id, id), eq(schema.bookings.customerId, u.id)));
  if (!b) notFound();
  const [history, [invoice], [review]] = await Promise.all([
    db.select().from(schema.statusHistory).where(and(eq(schema.statusHistory.entity, "booking"), eq(schema.statusHistory.entityId, b.id))).orderBy(asc(schema.statusHistory.createdAt)),
    db.select().from(schema.invoices).where(eq(schema.invoices.bookingId, b.id)),
    db.select().from(schema.reviews).where(eq(schema.reviews.bookingId, b.id)),
  ]);
  const svc = findService(b.serviceSlug);
  const wa = (await getBusiness()).whatsappHref(`Hello AUVIRA, I have a question about the price for booking ${b.ref}.`);
  const cancellable = ["draft", "submitted", "under_review", "quoted", "accepted", "scheduled", "assigned", "rescheduled"].includes(b.status);
  const reschedulable = ["accepted", "scheduled", "assigned"].includes(b.status);
  return (
    <>
      {sp.new && (
        <div role="status" className="mb-6 rounded-[20px] bg-lime p-5 sm:p-6">
          <p className="display text-[1.6rem]">Booking received: {b.ref}</p>
          {b.status === "quoted" && b.priceSource === "instant" ? (
            <p className="mt-1 text-sm">Your price is confirmed. Accept it below to get your invoice and pay by M-Pesa. We will confirm your team and arrival time.</p>
          ) : (
            <p className="mt-1 text-sm">We will check your price and confirm it, with your time, <T k="CONFIRM_SLA" fallback="shortly" />. Nothing is charged until you accept.</p>
          )}
        </div>
      )}
      <PageHead eyebrow={`Booking ${b.ref}`} title={svc?.service.name ?? humanise(b.serviceSlug)} actions={<Status s={b.status} />} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-6">
          {b.status === "quoted" && b.priceCents != null && (
            <Card className="!bg-navy text-paper on-dark ring-0">
              <p className="label text-lime">Your confirmed price</p>
              <p className="display mt-2 text-[2.6rem]">{formatKES(b.priceCents)}</p>
              {b.priceBreakdown && b.priceSource === "instant" && <div className="mt-4 max-w-md"><PriceBreakdown p={b.priceBreakdown} dark showReview={false} /></div>}
              {b.depositCents ? <p className="mt-1 text-sm text-paper/80">Deposit to secure the date: {formatKES(b.depositCents)}</p> : null}
              <ActionForm action={acceptPrice} className="mt-5">
                <input type="hidden" name="bookingId" value={b.id} />
                <SubmitButton className="btn btn-lime">Accept and get invoice</SubmitButton>
              </ActionForm>
              {wa.startsWith("https://wa.me/") && (
                <p className="mt-4 text-sm text-paper/80">
                  Questions about this price?{" "}
                  <a href={wa} target="_blank" rel="noopener" className="font-semibold text-lime underline underline-offset-2">Chat with us on WhatsApp</a>
                </p>
              )}
            </Card>
          )}
          <Card>
            <CardTitle>Details</CardTitle>
            <DL
              items={[
                ["Where", `${b.address}, ${b.area}`],
                ["Property", [b.propertyType, b.bedrooms != null && `${b.bedrooms} bed`, b.bathrooms != null && `${b.bathrooms} bath`, b.sizeSqm && `${b.sizeSqm} m²`].filter(Boolean).join(" · ")],
                ["When", `${b.date ? formatDate(b.date) : "Flexible date"}${b.timeWindow ? ` · ${b.timeWindow}` : ""}`],
                [b.contractId ? "Contract" : "Frequency", b.contractId ? <Link key="c" href={`${CONTRACT_BASE}/${b.contractId}`} className="underline underline-offset-4">Regular cleaning visit</Link> : "One-time"],
                ["On site", b.onsiteName ? `${b.onsiteName}${b.onsitePhone ? `, ${b.onsitePhone}` : ""}` : b.onsiteConfirmed ? `${b.contactName} (customer)` : "Not confirmed"],
                ["Add-ons", b.addons.length ? b.addons.join(", ") : "None"],
                ["Instructions", b.instructions],
                ["Price", b.status === "submitted" ? (b.priceCents ? `Estimate ${formatKES(b.priceCents)}, being confirmed by our team` : "Being confirmed by our team") : formatKES(b.priceCents)],
                ["Invoice", invoice ? <Link key="i" className="underline" href={`/account/invoices/${invoice.id}`}>{invoice.number}</Link> : "Issued when you accept the price"],
              ]}
            />
          </Card>
          {["completed", "reviewed"].includes(b.status) && (
            <Card>
              <CardTitle>Rate this clean</CardTitle>
              {review ? (
                <p className="text-sm text-ink-soft">Thank you. You rated this clean {review.rating}/5{review.status === "pending" ? " (awaiting moderation)" : ""}.</p>
              ) : (
                <ActionForm action={leaveReview} className="grid gap-4">
                  <input type="hidden" name="bookingId" value={b.id} />
                  <Checks name="rating" type="radio" label="Rating" required options={["1", "2", "3", "4", "5"].map((v) => ({ value: v, label: `${v} ★` }))} />
                  <Textarea name="comment" label="Comment" maxLength={1500} />
                  <SubmitButton>Submit review</SubmitButton>
                </ActionForm>
              )}
            </Card>
          )}
          <Card>
            <CardTitle>Something not right?</CardTitle>
            <ActionForm action={raiseComplaint} resetOnSuccess className="grid gap-4">
              <input type="hidden" name="bookingId" value={b.id} />
              {["completed", "in_progress"].includes(b.status) && (
                <p className="-mt-1 text-sm text-ink-soft">
                  Something missed? Choose Re-clean request within 24 hours of your clean and we come back free. <Link href="/our-promise" className="font-semibold underline underline-offset-4">Our promise</Link>
                </p>
              )}
              {["completed", "in_progress"].includes(b.status) && <PromiseDisclaimer compact />}
              <Select name="kind" label="Type" required defaultValue={b.status === "completed" ? "reclean" : "complaint"} options={[...(["completed", "in_progress"].includes(b.status) ? [{ value: "reclean", label: "Re-clean request" }] : []), { value: "complaint", label: "Complaint" }, { value: "damage", label: "Damage" }, { value: "incident", label: "Safety incident" }]} />
              <Textarea name="body" label="What happened?" required />
              <SubmitButton className="btn btn-ghost">Send to our team</SubmitButton>
            </ActionForm>
          </Card>
        </div>
        <div className="grid h-fit gap-6">
          <Card>
            <CardTitle>Progress</CardTitle>
            <Timeline items={history.map((h) => ({ at: h.createdAt, to: h.toStatus, from: h.fromStatus, note: h.note }))} />
          </Card>
          {reschedulable && (
            <Card>
              <CardTitle>Reschedule</CardTitle>
              <ActionForm action={rescheduleMyBooking} className="grid gap-4">
                <input type="hidden" name="bookingId" value={b.id} />
                <Input name="date" type="date" label="New date" required min={todayNairobi(1)} />
                <Select name="timeWindow" label="Time window" options={[...TIME_WINDOWS]} />
                <SubmitButton className="btn btn-ghost">Request new time</SubmitButton>
              </ActionForm>
            </Card>
          )}
          {cancellable && (
            <Card>
              <CardTitle>Cancel booking</CardTitle>
              <p className="mb-4 text-sm text-ink-soft">
                Cancellation policy: <T k="CANCELLATION_POLICY" fallback="see our terms" />
              </p>
              <ActionForm action={cancelMyBooking} className="grid gap-4">
                <input type="hidden" name="bookingId" value={b.id} />
                <Input name="reason" label="Reason" />
                <SubmitButton className="btn btn-ghost !text-danger">Cancel this booking</SubmitButton>
              </ActionForm>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
