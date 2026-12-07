import "server-only";
import { and, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { getDb, schema } from "../db";
import { audit, recordStatus, type Actor } from "../audit";
import { notify, notifyUser } from "../notify";
import { createShift } from "./scheduling";
import { findService } from "@/config/services";
import { formatDate, humanise } from "@/lib/format";
import { addDays, assignedMinutes, mondayOf } from "@/lib/hours";
import { depositSatisfied, jobSize, jobSlot, pickCleaners, type Candidate } from "@/lib/dispatch";

/**
 * Automatic dispatch. Once a customer has committed to a job (deposit paid,
 * or accepted when the job has no deposit), free cleaners are found and the
 * job lands on their shifts without anyone at the office lifting a finger.
 * When nobody is free, operations is told straight away so a person can step in.
 */

export type DispatchResult =
  | { outcome: "assigned"; employeeIds: string[]; partial: boolean }
  | { outcome: "skipped"; reason: string }
  | { outcome: "unassigned"; reason: string };

const READY = ["accepted", "rescheduled", "scheduled"];

/** Called after a payment lands or a no-deposit job is accepted. Never throws. */
export async function dispatchIfReady(bookingId: string): Promise<DispatchResult> {
  try {
    const db = await getDb();
    const [b] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, bookingId));
    if (!b) return { outcome: "skipped", reason: "Booking not found." };
    if (!READY.includes(b.status)) return { outcome: "skipped", reason: `Booking is ${b.status}.` };
    const invs = await db.select().from(schema.invoices).where(and(eq(schema.invoices.bookingId, b.id), eq(schema.invoices.kind, "invoice"), ne(schema.invoices.status, "void")));
    const paid = invs.reduce((t, i) => t + i.paidCents, 0);
    // A job with a deposit waits for it; a job without one goes once it is accepted.
    if (b.depositCents && !depositSatisfied(paid, b.depositCents)) return { outcome: "skipped", reason: "Deposit not paid yet." };
    return await autoAssign(null, b.id);
  } catch (e) {
    console.error("[dispatch]", bookingId, e);
    return { outcome: "unassigned", reason: (e as Error).message };
  }
}

/** Finds free cleaners for a booking and puts the job on their shifts. */
export async function autoAssign(actor: Actor, bookingId: string): Promise<DispatchResult> {
  const db = await getDb();
  const [b] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, bookingId));
  if (!b) return { outcome: "skipped", reason: "Booking not found." };

  const existing = await db.select().from(schema.shifts).where(and(eq(schema.shifts.bookingId, b.id), ne(schema.shifts.status, "cancelled")));
  if (existing.length) return { outcome: "skipped", reason: "Cleaners are already assigned." };

  const service = findService(b.serviceSlug)?.service.name ?? humanise(b.serviceSlug);
  if (!b.date) return unassigned(actor, b, service, "The booking has no date yet, so it cannot be scheduled.");

  const size = jobSize(b.priceBreakdown);
  const slot = jobSlot(b.timeWindow, size.minutes);

  // Everyone who can be sent: active employees, with that day's and that week's shifts.
  const emps = await db
    .select({ e: schema.employees, u: schema.users })
    .from(schema.employees)
    .innerJoin(schema.users, eq(schema.users.id, schema.employees.userId))
    .where(eq(schema.employees.status, "active"));
  if (!emps.length) return unassigned(actor, b, service, "There are no active employees to assign.");
  const monday = mondayOf(b.date);
  const week = await db
    .select()
    .from(schema.shifts)
    .where(and(inArray(schema.shifts.employeeId, emps.map((x) => x.e.id)), gte(schema.shifts.date, monday), lte(schema.shifts.date, addDays(monday, 6)), ne(schema.shifts.status, "cancelled")));
  const cands: Candidate[] = emps.map(({ e }) => {
    const mine = week.filter((s) => s.employeeId === e.id);
    return {
      id: e.id,
      employeeNo: e.employeeNo,
      dayShifts: mine.filter((s) => s.date === b.date).map((s) => ({ start: s.start, end: s.end, area: s.area })),
      weekMinutes: mine.reduce((t, s) => t + assignedMinutes(s), 0),
    };
  });

  const picked = pickCleaners(cands, slot, b.area, size.team);
  if (!picked.length) return unassigned(actor, b, service, `No cleaner is free on ${formatDate(b.date)}, ${slot.start}–${slot.end}.`);

  const notes = [`${service} · ${b.ref}`, size.team > 1 ? `Team of ${size.team}` : null, size.estimated ? "Length estimated: check the job" : null].filter(Boolean).join(" · ");
  const made: string[] = [];
  for (const c of picked) {
    try {
      // createShift re-checks for clashes, so two payments at once cannot double-book anyone.
      await createShift(actor, { employeeId: c.id, date: b.date, start: slot.start, end: slot.end, area: b.area, notes, bookingId: b.id }, { notify: false });
      made.push(c.id);
    } catch (e) {
      console.error("[dispatch] shift", b.ref, (e as Error).message);
    }
  }
  if (!made.length) return unassigned(actor, b, service, "The free cleaners were booked by another job a moment ago.");

  // Move the booking along: accepted → scheduled → assigned.
  const step = async (from: string, to: string, note?: string) => {
    const moved = await db.update(schema.bookings).set({ status: to, updatedAt: new Date() }).where(and(eq(schema.bookings.id, b.id), eq(schema.bookings.status, from))).returning({ id: schema.bookings.id });
    if (moved.length) await recordStatus(actor, "booking", b.id, from, to, note);
    return moved.length > 0;
  };
  if (b.status !== "scheduled") await step(b.status, "scheduled", `${formatDate(b.date)}, ${slot.start}–${slot.end}`);
  await db.update(schema.bookings).set({ assignedEmployeeId: made[0] }).where(eq(schema.bookings.id, b.id));
  const partial = made.length < size.team;
  if (!partial) await step("scheduled", "assigned", actor ? "Assigned by staff using auto-assign" : "Assigned automatically");
  await audit(actor, "auto_assign", "booking", b.id, { employees: made, slot, team: size.team });

  // Tell each cleaner, the customer, and (if short-handed) operations.
  const people = emps.filter((x) => made.includes(x.e.id));
  const when = `${formatDate(b.date)}, ${slot.start}–${slot.end}`;
  for (const { u } of people) {
    await notifyUser(
      { id: u.id, email: u.email, phone: u.phone, notifyEmail: u.notifyEmail, notifySms: u.notifySms },
      "shift_new",
      `New job: ${service}, ${when}`,
      `You have a new job.\n\n${service} (${b.ref}) in ${b.area}, ${when}.\nAddress: ${b.address}${b.onsiteName ? `\nOn site: ${b.onsiteName}${b.onsitePhone ? `, ${b.onsitePhone}` : ""}` : ""}${b.instructions ? `\nInstructions: ${b.instructions}` : ""}${made.length > 1 ? `\nYou are one of a team of ${made.length}.` : ""}\n\nClock in from your shifts page when you arrive.`,
    );
  }
  const first = (n: string | null) => n?.trim().split(/\s+/)[0] ?? "Your cleaner";
  const names = people.map(({ u }) => first(u.name));
  await notifyUser(
    { id: b.customerId, phone: b.contactPhone, email: b.contactEmail },
    "booking_assigned",
    `Your clean is booked: ${formatDate(b.date)}`,
    `Good news: your ${service.toLowerCase()} (${b.ref}) is booked for ${when}. ${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)} will` : `${names[0]} will`} be there. We will be in touch if anything changes.`,
  );
  if (partial) await alertOps(b, service, `Only ${made.length} of the ${size.team} cleaners this job needs were free on ${when}. Add the rest in the scheduler.`);
  return { outcome: "assigned", employeeIds: made, partial };
}

async function unassigned(actor: Actor, b: typeof schema.bookings.$inferSelect, service: string, reason: string): Promise<DispatchResult> {
  await audit(actor, "auto_assign_failed", "booking", b.id, { reason });
  await alertOps(b, service, reason);
  return { outcome: "unassigned", reason };
}

/** In-app and email to operations managers and super admins. */
async function alertOps(b: typeof schema.bookings.$inferSelect, service: string, reason: string) {
  const db = await getDb();
  const staff = await db
    .selectDistinct({ id: schema.users.id, email: schema.users.email })
    .from(schema.userRoles)
    .innerJoin(schema.users, eq(schema.users.id, schema.userRoles.userId))
    .where(inArray(schema.userRoles.role, ["operations", "super_admin"]));
  const subject = `Assign a cleaner: ${b.ref}`;
  const body = `${service} (${b.ref}) in ${b.area} is paid and ready, but could not be assigned automatically.\n\n${reason}\n\nOpen the booking in Admin → Bookings to assign it.`;
  for (const s of staff) {
    await notify({ userId: s.id, channel: "in_app", template: "dispatch_needed", subject, body });
    if (s.email) await notify({ userId: s.id, to: s.email, channel: "email", template: "dispatch_needed", subject, body });
  }
}

/** Takes a cancelled or moved job off its cleaners' shifts and tells them. */
export async function releaseShifts(actor: Actor, bookingId: string, reason: string) {
  const db = await getDb();
  const open = await db
    .select({ s: schema.shifts, userId: schema.employees.userId })
    .from(schema.shifts)
    .innerJoin(schema.employees, eq(schema.employees.id, schema.shifts.employeeId))
    .where(and(eq(schema.shifts.bookingId, bookingId), eq(schema.shifts.status, "scheduled")));
  for (const { s, userId } of open) {
    await db.update(schema.shifts).set({ status: "cancelled", notes: [s.notes, reason].filter(Boolean).join(" · "), updatedAt: new Date() }).where(eq(schema.shifts.id, s.id));
    await audit(actor, "cancelled", "shift", s.id, { reason });
    await notify({ userId, channel: "in_app", template: "shift_cancelled", subject: "Shift cancelled", body: `Your shift on ${formatDate(s.date)}, ${s.start}–${s.end} in ${s.area} is off: ${reason.toLowerCase()}.` });
  }
  if (open.length) await db.update(schema.bookings).set({ assignedEmployeeId: null }).where(eq(schema.bookings.id, bookingId));
  return open.length;
}
