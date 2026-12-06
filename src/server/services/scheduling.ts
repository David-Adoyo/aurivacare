import "server-only";
import { and, asc, eq, gte, lte, ne } from "drizzle-orm";
import { getDb, schema } from "../db";
import { audit, type Actor } from "../audit";
import { notify } from "../notify";
import { syncBookingFromShifts } from "./jobflow";
import { DomainError } from "./commerce";
import { todayNairobi } from "@/lib/format";
import { isDate, isTime, nairobiInstant, overlaps, totals, type HoursTotals } from "@/lib/hours";

/**
 * Scheduler and employee hours. A shift is assigned time; worked time comes
 * from the employee's clock-in/out, or from hours a manager records.
 */

export type ShiftInput = { employeeId: string; date: string; start: string; end: string; area: string; breakMinutes?: number; notes?: string | null; bookingId?: string | null };

function check(s: ShiftInput) {
  if (!s.employeeId) throw new DomainError("Choose an employee.");
  if (!isDate(s.date)) throw new DomainError("Choose a valid date.");
  if (!isTime(s.start) || !isTime(s.end)) throw new DomainError("Enter start and end times as HH:MM.");
  if (s.end <= s.start) throw new DomainError("The shift must end after it starts.");
  if (!s.area) throw new DomainError("Choose an area.");
  const brk = s.breakMinutes ?? 0;
  if (!Number.isInteger(brk) || brk < 0 || brk > 240) throw new DomainError("Break must be between 0 and 240 minutes.");
}

async function assertNoClash(employeeId: string, date: string, start: string, end: string, exceptId?: string) {
  const db = await getDb();
  const same = await db.select().from(schema.shifts).where(and(eq(schema.shifts.employeeId, employeeId), eq(schema.shifts.date, date), ne(schema.shifts.status, "cancelled")));
  const clash = same.find((x) => x.id !== exceptId && overlaps(start, end, x.start, x.end));
  if (clash) throw new DomainError(`This employee already has a shift on ${date}, ${clash.start}–${clash.end}.`);
}

async function employeeOrThrow(id: string) {
  const db = await getDb();
  const [e] = await db.select().from(schema.employees).where(eq(schema.employees.id, id));
  if (!e) throw new DomainError("Employee not found.");
  if (e.status === "terminated" || e.status === "inactive") throw new DomainError("This employee is not active.");
  return e;
}

async function shiftOrThrow(id: string) {
  const db = await getDb();
  const [s] = await db.select().from(schema.shifts).where(eq(schema.shifts.id, id));
  if (!s) throw new DomainError("Shift not found.");
  return s;
}

export async function createShift(actor: Actor, s: ShiftInput, opts: { notify?: boolean } = {}) {
  check(s);
  const e = await employeeOrThrow(s.employeeId);
  await assertNoClash(s.employeeId, s.date, s.start, s.end);
  const db = await getDb();
  const [row] = await db
    .insert(schema.shifts)
    .values({ employeeId: s.employeeId, date: s.date, start: s.start, end: s.end, area: s.area, breakMinutes: s.breakMinutes ?? 0, notes: s.notes || null, bookingId: s.bookingId || null, createdBy: actor?.id ?? null })
    .returning();
  await audit(actor, "create", "shift", row.id, { employeeId: s.employeeId, date: s.date });
  if (opts.notify !== false) await notify({ userId: e.userId, channel: "in_app", template: "shift_new", subject: "New shift", body: `Shift on ${s.date}, ${s.start}–${s.end} in ${s.area}.` });
  return row;
}

export async function updateShift(actor: Actor, id: string, s: ShiftInput) {
  const cur = await shiftOrThrow(id);
  if (cur.status === "completed" || cur.status === "cancelled") throw new DomainError("Completed or cancelled shifts cannot be rescheduled.");
  check(s);
  const e = await employeeOrThrow(s.employeeId);
  await assertNoClash(s.employeeId, s.date, s.start, s.end, id);
  const db = await getDb();
  await db
    .update(schema.shifts)
    .set({ employeeId: s.employeeId, date: s.date, start: s.start, end: s.end, area: s.area, breakMinutes: s.breakMinutes ?? 0, notes: s.notes || null, updatedAt: new Date() })
    .where(eq(schema.shifts.id, id));
  await audit(actor, "update", "shift", id, { from: { employeeId: cur.employeeId, date: cur.date, start: cur.start, end: cur.end }, to: { employeeId: s.employeeId, date: s.date, start: s.start, end: s.end } });
  await notify({ userId: e.userId, channel: "in_app", template: "shift_changed", subject: "Shift updated", body: `Your shift is now ${s.date}, ${s.start}–${s.end} in ${s.area}.` });
}

/** A manager records the hours actually worked (overrides any clock times). */
export async function recordHours(actor: Actor, id: string, h: { start: string; end: string; breakMinutes: number; notes?: string | null }) {
  const cur = await shiftOrThrow(id);
  if (cur.status === "cancelled") throw new DomainError("Cancelled shifts have no hours.");
  if (!isTime(h.start) || !isTime(h.end)) throw new DomainError("Enter times as HH:MM.");
  if (h.end <= h.start) throw new DomainError("Finish must be after start.");
  if (!Number.isInteger(h.breakMinutes) || h.breakMinutes < 0 || h.breakMinutes > 240) throw new DomainError("Break must be between 0 and 240 minutes.");
  if (cur.date > todayNairobi()) throw new DomainError("Hours can only be recorded on or after the shift date.");
  const db = await getDb();
  await db
    .update(schema.shifts)
    .set({ clockInAt: nairobiInstant(cur.date, h.start), clockOutAt: nairobiInstant(cur.date, h.end), breakMinutes: h.breakMinutes, hoursSource: "manual", status: "completed", notes: h.notes || cur.notes, updatedAt: new Date() })
    .where(eq(schema.shifts.id, id));
  await audit(actor, "record_hours", "shift", id, { start: h.start, end: h.end, breakMinutes: h.breakMinutes });
  await syncBookingFromShifts(actor, cur.bookingId);
}

export async function setShiftStatus(actor: Actor, id: string, status: "cancelled" | "no_show" | "scheduled") {
  const cur = await shiftOrThrow(id);
  if (status === "no_show" && cur.date > todayNairobi()) throw new DomainError("A shift cannot be a no-show before its date.");
  if (status === "cancelled" && cur.status === "completed") throw new DomainError("Completed shifts cannot be cancelled. Correct the hours instead.");
  const db = await getDb();
  const reset = status === "scheduled" ? { clockInAt: null, clockOutAt: null, hoursSource: null } : {};
  await db.update(schema.shifts).set({ status, ...reset, updatedAt: new Date() }).where(eq(schema.shifts.id, id));
  await audit(actor, status === "scheduled" ? "reopen" : status, "shift", id, { from: cur.status });
  if (status === "no_show") await syncBookingFromShifts(actor, cur.bookingId);
  if (status === "cancelled") {
    const [e] = await db.select().from(schema.employees).where(eq(schema.employees.id, cur.employeeId));
    if (e) await notify({ userId: e.userId, channel: "in_app", template: "shift_cancelled", subject: "Shift cancelled", body: `Your shift on ${cur.date}, ${cur.start}–${cur.end} has been cancelled.` });
  }
}

/* Employee self-service */

async function ownShift(userId: string, id: string) {
  const db = await getDb();
  const [row] = await db
    .select({ s: schema.shifts })
    .from(schema.shifts)
    .innerJoin(schema.employees, eq(schema.employees.id, schema.shifts.employeeId))
    .where(and(eq(schema.shifts.id, id), eq(schema.employees.userId, userId)));
  if (!row) throw new DomainError("Shift not found.");
  return row.s;
}

export async function clockIn(user: { id: string; roles: string[] }, id: string) {
  const s = await ownShift(user.id, id);
  if (s.status !== "scheduled") throw new DomainError("This shift is not open for clock-in.");
  if (s.date !== todayNairobi()) throw new DomainError("You can only clock in on the day of the shift.");
  const db = await getDb();
  await db.update(schema.shifts).set({ clockInAt: new Date(), status: "in_progress", hoursSource: "clock", updatedAt: new Date() }).where(eq(schema.shifts.id, id));
  await audit(user, "clock_in", "shift", id);
  await syncBookingFromShifts(user, s.bookingId);
}

export async function clockOut(user: { id: string; roles: string[] }, id: string) {
  const s = await ownShift(user.id, id);
  if (s.status !== "in_progress" || !s.clockInAt) throw new DomainError("Clock in first.");
  const db = await getDb();
  await db.update(schema.shifts).set({ clockOutAt: new Date(), status: "completed", updatedAt: new Date() }).where(eq(schema.shifts.id, id));
  await audit(user, "clock_out", "shift", id);
  await syncBookingFromShifts(user, s.bookingId);
}

export async function myShifts(userId: string, from: string, to: string) {
  const db = await getDb();
  const [e] = await db.select().from(schema.employees).where(eq(schema.employees.userId, userId));
  if (!e) return null;
  const rows = await db
    .select()
    .from(schema.shifts)
    .where(and(eq(schema.shifts.employeeId, e.id), gte(schema.shifts.date, from), lte(schema.shifts.date, to)))
    .orderBy(asc(schema.shifts.date), asc(schema.shifts.start));
  const all = await db.select().from(schema.shifts).where(eq(schema.shifts.employeeId, e.id));
  return { employee: e, shifts: rows, cumulative: totals(all, todayNairobi()) };
}

/* Reporting */

export async function employeesWithNames() {
  const db = await getDb();
  return db
    .select({ e: schema.employees, name: schema.users.name })
    .from(schema.employees)
    .innerJoin(schema.users, eq(schema.users.id, schema.employees.userId))
    .orderBy(asc(schema.employees.employeeNo));
}

export async function shiftsBetween(from: string, to: string) {
  const db = await getDb();
  return db.select().from(schema.shifts).where(and(gte(schema.shifts.date, from), lte(schema.shifts.date, to))).orderBy(asc(schema.shifts.date), asc(schema.shifts.start));
}

export async function getShift(id: string) {
  const db = await getDb();
  const [row] = await db
    .select({ s: schema.shifts, e: schema.employees, name: schema.users.name })
    .from(schema.shifts)
    .innerJoin(schema.employees, eq(schema.employees.id, schema.shifts.employeeId))
    .innerJoin(schema.users, eq(schema.users.id, schema.employees.userId))
    .where(eq(schema.shifts.id, id));
  return row ?? null;
}

export type HoursRow = { employeeId: string; employeeNo: string; name: string; status: string; period: HoursTotals; cumulative: HoursTotals };

/** Per-employee assigned vs worked for a period, plus all-time cumulative totals. */
export async function hoursReport(from: string, to: string): Promise<{ rows: HoursRow[]; period: HoursTotals; cumulative: HoursTotals }> {
  const db = await getDb();
  const [emps, all] = await Promise.all([employeesWithNames(), db.select().from(schema.shifts)]);
  const today = todayNairobi();
  const rows = emps.map(({ e, name }) => {
    const mine = all.filter((s) => s.employeeId === e.id);
    return {
      employeeId: e.id,
      employeeNo: e.employeeNo,
      name: name ?? "—",
      status: e.status,
      period: totals(mine.filter((s) => s.date >= from && s.date <= to), today),
      cumulative: totals(mine, today),
    };
  });
  return { rows, period: totals(all.filter((s) => s.date >= from && s.date <= to), today), cumulative: totals(all, today) };
}
