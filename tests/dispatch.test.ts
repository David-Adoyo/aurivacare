import { describe, expect, it } from "vitest";
import { and, eq, ne } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { DEMO_PHONES } from "@/server/db/seed";
import { acceptBookingPrice, cancelBooking, createBooking, handleMpesaCallback, initiatePayment, priceBooking } from "@/server/services/commerce";
import { autoAssign, dispatchIfReady } from "@/server/services/dispatch";
import { bookingSchema } from "@/lib/schemas";
import { depositSatisfied, isFree, jobSize, jobSlot, pickCleaners, windowStart, type Candidate } from "@/lib/dispatch";

describe("dispatch rules", () => {
  it("starts the job when the customer's window opens", () => {
    expect(windowStart("Morning (8am–12pm)")).toBe("08:00");
    expect(windowStart("Afternoon (12pm–4pm)")).toBe("12:00");
    expect(windowStart("Evening (4pm–7pm)")).toBe("16:00");
    expect(windowStart("Any time")).toBe("08:00");
    expect(windowStart(null)).toBe("08:00");
  });
  it("sizes the shift from the price estimate, rounded up to half an hour", () => {
    expect(jobSize({ durationHours: 3.2, team: 2 })).toEqual({ minutes: 210, team: 2, estimated: false });
    expect(jobSize(null)).toEqual({ minutes: 240, team: 1, estimated: true });
    expect(jobSlot("Afternoon (12pm–4pm)", 210)).toEqual({ start: "12:00", end: "15:30" });
  });
  it("only picks cleaners who are free, with travel time, under the daily limit", () => {
    const slot = { start: "12:00", end: "15:00" };
    const c = (id: string, dayShifts: Candidate["dayShifts"], weekMinutes = 0): Candidate => ({ id, employeeNo: id, dayShifts, weekMinutes });
    expect(isFree(c("a", [{ start: "08:00", end: "11:45", area: "X" }]), slot)).toBe(false); // ends 15 min before: no travel time
    expect(isFree(c("a", [{ start: "08:00", end: "11:30", area: "X" }]), slot)).toBe(true);
    expect(isFree(c("a", [{ start: "06:00", end: "11:30", area: "X" }, { start: "15:30", end: "18:00", area: "X" }]), slot)).toBe(false); // over 10 hours
    const picked = pickCleaners(
      [c("busy", [{ start: "13:00", end: "14:00", area: "Kilimani" }]), c("heavy", [], 900), c("light", [], 60), c("near", [{ start: "08:00", end: "10:00", area: "Kilimani" }], 1200)],
      slot, "Kilimani", 2,
    );
    expect(picked.map((x) => x.id)).toEqual(["near", "light"]); // same area first, then fewest hours
  });
  it("waits for the deposit", () => {
    expect(depositSatisfied(0, 200000)).toBe(false);
    expect(depositSatisfied(199900, 200000)).toBe(false);
    expect(depositSatisfied(200000, 200000)).toBe(true);
    expect(depositSatisfied(100, null)).toBe(true);
  });
});

const cb = (id: string, amountKes: number) => ({
  Body: { stkCallback: { MerchantRequestID: "m", CheckoutRequestID: id, ResultCode: 0, ResultDesc: "ok", CallbackMetadata: { Item: [{ Name: "Amount", Value: amountKes }, { Name: "MpesaReceiptNumber", Value: `R${id.slice(-8)}` }] } } },
});
const settle = () => new Promise((r) => setTimeout(r, 400));

describe("automatic assignment", () => {
  it("assigns a free cleaner once the deposit is paid, and frees them on cancellation", async () => {
    const db = await getDb();
    const [cu] = await db.select().from(schema.users).where(eq(schema.users.phone, DEMO_PHONES.customer));
    const user = { id: cu.id, roles: ["customer"] };
    const ops = { id: "ops-test", roles: ["operations"] };
    const book = (date: string) =>
      createBooking(user, bookingSchema.parse({ onsiteConfirmed: "on", serviceSlug: "regular-cleaning", area: "Kilimani", address: "Flat 4, Kilimani", propertyType: "Apartment", bedrooms: "1", bathrooms: "1", frequency: "one_time", date, timeWindow: "Morning (8am–12pm)", contactName: "Test Customer", contactPhone: "0700 000 101" }));
    const crew = async (id: string) => db.select().from(schema.shifts).where(and(eq(schema.shifts.bookingId, id), ne(schema.shifts.status, "cancelled")));

    const b = await book("2027-03-03");
    await priceBooking(ops, b.id, 400000, 160000);
    const inv = await acceptBookingPrice(user, b.id);
    await settle();
    expect(await crew(b.id)).toHaveLength(0); // accepted, but the deposit is not in yet
    expect((await dispatchIfReady(b.id)).outcome).toBe("skipped");

    const p = await initiatePayment(user, inv.id, "+254700000101", "deposit");
    await handleMpesaCallback(cb(p.checkoutRequestId!, 1600));
    await settle();
    const shifts = await crew(b.id);
    expect(shifts).toHaveLength(1);
    expect(shifts[0]).toMatchObject({ date: "2027-03-03", start: "08:00", area: "Kilimani" });
    const [after] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, b.id));
    expect(after.status).toBe("assigned");
    expect(after.assignedEmployeeId).toBe(shifts[0].employeeId);
    expect((await dispatchIfReady(b.id)).outcome).toBe("skipped"); // never twice

    // Both demo cleaners get one job each before anyone is double-booked; a third job has nobody.
    const b2 = await book("2027-03-03");
    await priceBooking(ops, b2.id, 400000, 0);
    await acceptBookingPrice(user, b2.id); // no deposit: goes as soon as it is accepted
    await settle();
    const s2 = await crew(b2.id);
    expect(s2).toHaveLength(1);
    expect(s2[0].employeeId).not.toBe(shifts[0].employeeId);
    const b3 = await book("2027-03-03");
    await priceBooking(ops, b3.id, 400000, 0);
    await acceptBookingPrice(user, b3.id);
    await settle();
    expect(await crew(b3.id)).toHaveLength(0);
    const alerts = await db.select().from(schema.notifications).where(eq(schema.notifications.template, "dispatch_needed"));
    expect(alerts.some((n) => n.subject?.includes(b3.ref))).toBe(true);

    // Cancelling frees the cleaner, and the waiting job can then take them.
    await cancelBooking(user, b2.id);
    expect(await crew(b2.id)).toHaveLength(0);
    const r = await autoAssign(ops, b3.id);
    expect(r.outcome).toBe("assigned");
  });
});
