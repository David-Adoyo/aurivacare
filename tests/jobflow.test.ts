import { describe, expect, it } from "vitest";
import { and, eq, inArray, ne } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { DEMO_PHONES } from "@/server/db/seed";
import { acceptBookingPrice, createBooking, createQuoteRequest, handleMpesaCallback, initiatePayment, priceBooking, sendQuote, transitionBooking } from "@/server/services/commerce";
import { clockIn, clockOut, createShift } from "@/server/services/scheduling";
import { runDaily } from "@/server/services/jobflow";
import { bookingSchema, quoteSchema } from "@/lib/schemas";
import { todayNairobi } from "@/lib/format";

const settle = () => new Promise((r) => setTimeout(r, 400));
const cb = (id: string, amountKes: number) => ({
  Body: { stkCallback: { MerchantRequestID: "m", CheckoutRequestID: id, ResultCode: 0, ResultDesc: "ok", CallbackMetadata: { Item: [{ Name: "Amount", Value: amountKes }, { Name: "MpesaReceiptNumber", Value: `R${id.slice(-8)}` }] } } },
});

async function setup() {
  const db = await getDb();
  const user = async (phone: string, role: string) => {
    const [u] = await db.select().from(schema.users).where(eq(schema.users.phone, phone));
    return { id: u.id, roles: [role] };
  };
  const customer = await user(DEMO_PHONES.customer, "customer");
  const ops = { id: "ops-test", roles: ["operations"] };
  const book = (date: string, timeWindow = "Morning (8am–12pm)") =>
    createBooking(customer, bookingSchema.parse({ onsiteConfirmed: "on", serviceSlug: "regular-cleaning", area: "Kilimani", address: "Flat 9, Kilimani", propertyType: "Apartment", bedrooms: "1", bathrooms: "1", frequency: "one_time", date, timeWindow, contactName: "Test Customer", contactPhone: "0700 000 101", contactEmail: "test.customer@example.com" }));
  const sent = async (template: string, text: string) =>
    (await db.select().from(schema.notifications).where(eq(schema.notifications.template, template))).filter((n) => `${n.subject} ${n.body}`.includes(text));
  return { db, customer, ops, book, sent };
}

describe("job flow", () => {
  it("follows the cleaners' clock: in progress on arrival, completed when all are done, then asks for the balance and a review", async () => {
    const { db, customer, ops, book, sent } = await setup();
    const today = todayNairobi();
    const b = await book(today, "Evening (4pm–7pm)");
    await priceBooking(ops, b.id, 300000, 0);
    await acceptBookingPrice(customer, b.id);
    await settle(); // the demo cleaners are busy this evening, so dispatch leaves it for a person

    const [emp] = await db.select({ e: schema.employees, u: schema.users }).from(schema.employees).innerJoin(schema.users, eq(schema.users.id, schema.employees.userId)).where(eq(schema.employees.employeeNo, "AUV-E901"));
    const shift = await createShift(ops, { employeeId: emp.e.id, date: today, start: "19:00", end: "21:00", area: "Kilimani", bookingId: b.id });
    await transitionBooking(ops, b.id, "scheduled");
    await transitionBooking(ops, b.id, "assigned");
    const cleaner = { id: emp.u.id, roles: ["employee"] };
    const status = async () => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, b.id)))[0].status;

    await clockIn(cleaner, shift.id);
    expect(await status()).toBe("in_progress");
    await clockOut(cleaner, shift.id);
    expect(await status()).toBe("completed");
    expect(await sent("payment_balance_due", b.ref)).not.toHaveLength(0); // nothing paid yet: balance requested
    const reviews = await sent("booking_review_request", b.id);
    expect(reviews.length).toBeGreaterThan(0);
    expect(reviews.some((n) => n.body.startsWith("Demo just finished"))).toBe(true); // names the cleaner (first name of "Demo Cleaner Wanjiku")

    // Running the daily job later does not ask again.
    await runDaily();
    expect(await sent("booking_review_request", b.id)).toHaveLength(reviews.length);
  });

  it("sends the day-before reminders, balance and deposit requests, and closes expired quotes, each only once", async () => {
    const { db, customer, ops, book, sent } = await setup();
    const tomorrow = todayNairobi(1);

    // Paid deposit → assigned for tomorrow morning.
    const b = await book(tomorrow);
    await priceBooking(ops, b.id, 500000, 200000);
    const inv = await acceptBookingPrice(customer, b.id);
    const p = await initiatePayment(customer, inv.id, "+254700000101", "deposit");
    await handleMpesaCallback(cb(p.checkoutRequestId!, 2000));
    await settle();
    const crew = await db.select().from(schema.shifts).where(and(eq(schema.shifts.bookingId, b.id), ne(schema.shifts.status, "cancelled")));
    expect(crew).toHaveLength(1);

    // Accepted a while ago, deposit still unpaid.
    const late = await book(todayNairobi(5));
    await priceBooking(ops, late.id, 400000, 160000);
    const lateInv = await acceptBookingPrice(customer, late.id);
    await db.update(schema.invoices).set({ issuedAt: new Date(Date.now() - 30 * 3600e3) }).where(eq(schema.invoices.id, lateInv.id));

    // A quotation that ran out yesterday.
    const qr = await createQuoteRequest(customer, quoteSchema.parse({ contactName: "Site Lead", contactPhone: "0700000101", projectType: "Office", area: "Westlands", siteAddress: "Tower C, Westlands", scope: "Deep clean of a two-floor office before move-in." }));
    const q = await sendQuote(ops, qr.id, { amountCents: 900000, scope: "Two floors", validUntil: "2099-01-01" });
    await db.update(schema.quotes).set({ validUntil: todayNairobi(-1) }).where(eq(schema.quotes.id, q.id));

    const first = await runDaily();
    expect(first.visitReminders).toBeGreaterThanOrEqual(1);
    expect(first.cleanerReminders).toBeGreaterThanOrEqual(1);
    expect(first.balanceRequests).toBeGreaterThanOrEqual(1);
    expect(first.depositNudges).toBeGreaterThanOrEqual(1);
    expect(first.expiredQuotes).toBeGreaterThanOrEqual(1);
    expect(await sent("booking_reminder", b.ref)).not.toHaveLength(0);
    expect(await sent("shift_reminder", b.ref)).not.toHaveLength(0);
    expect((await sent("payment_balance_due", b.ref)).some((n) => n.body.includes("KES 3,000"))).toBe(true); // 5,000 − 2,000 deposit
    expect(await sent("payment_deposit_reminder", late.ref)).not.toHaveLength(0);
    const [qNow] = await db.select().from(schema.quotes).where(eq(schema.quotes.id, q.id));
    expect(qNow.status).toBe("expired");

    // A second run the same day sends nothing new.
    const again = await runDaily();
    expect(again).toMatchObject({ visitReminders: 0, cleanerReminders: 0, balanceRequests: 0, depositNudges: 0, expiredQuotes: 0 });
    const keys = await db.select().from(schema.jobMessages).where(inArray(schema.jobMessages.bookingId, [b.id, late.id]));
    expect(keys.length).toBeGreaterThanOrEqual(4);
  });

  it("reminds customers about prices and quotations they have not answered: a nudge, then a last reminder, never twice", async () => {
    const { db, customer, ops, book, sent } = await setup();
    const daysAgo = (d: number) => new Date(Date.now() - d * 24 * 3600e3);

    const b = await book(todayNairobi(10));
    await priceBooking(ops, b.id, 450000, 180000);
    await runDaily();
    expect(await sent("booking_price_reminder", b.ref)).toHaveLength(0); // priced just now: too soon

    await db.update(schema.bookings).set({ updatedAt: daysAgo(1.5) }).where(eq(schema.bookings.id, b.id));
    await runDaily();
    const first = await sent("booking_price_reminder", b.ref);
    expect(first.map((n) => n.channel).sort()).toEqual(["email", "in_app", "sms"]);
    expect(first.find((n) => n.channel === "email")?.body).toContain("KES 4,500");
    await runDaily();
    expect(await sent("booking_price_reminder", b.ref)).toHaveLength(3); // not again

    await db.update(schema.bookings).set({ updatedAt: daysAgo(4) }).where(eq(schema.bookings.id, b.id));
    await runDaily();
    expect(await sent("booking_price_reminder_last", b.ref)).toHaveLength(3);
    await runDaily();
    expect(await sent("booking_price_reminder_last", b.ref)).toHaveLength(3);

    // Accepted bookings are left alone.
    const done = await book(todayNairobi(12));
    await priceBooking(ops, done.id, 300000, 0);
    await acceptBookingPrice(customer, done.id);
    await db.update(schema.bookings).set({ updatedAt: daysAgo(2) }).where(eq(schema.bookings.id, done.id));
    await runDaily();
    expect(await sent("booking_price_reminder", done.ref)).toHaveLength(0);

    // A project quotation unanswered for two days, still valid.
    const qr = await createQuoteRequest(customer, quoteSchema.parse({ contactName: "Site Lead", contactPhone: "0700000101", contactEmail: "site.lead@example.com", projectType: "Office", area: "Westlands", siteAddress: "Tower D, Westlands", scope: "Post-construction clean of a show flat." }));
    const q = await sendQuote(ops, qr.id, { amountCents: 1200000, scope: "Show flat", validUntil: todayNairobi(14) });
    await db.update(schema.quotes).set({ createdAt: daysAgo(3) }).where(eq(schema.quotes.id, q.id));
    await runDaily();
    await runDaily();
    const qs = await sent("quote_reminder", q.number ?? qr.ref);
    expect(qs.filter((n) => n.channel === "email")).toHaveLength(1);
  });
});
