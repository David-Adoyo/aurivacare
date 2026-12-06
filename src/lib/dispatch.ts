import { toMinutes } from "./hours";

/**
 * Automatic job assignment: the pure rules (no database), so they can be tested.
 * The service in server/services/dispatch.ts loads the data and applies them.
 */

/** Cleaners need time to get from one job to the next. */
export const TRAVEL_BUFFER_MIN = 30;
/** No cleaner is given more than this much assigned time in one day. */
export const MAX_DAY_MIN = 10 * 60;
/** Used when a job has no time estimate (e.g. a quotation without one). */
export const DEFAULT_JOB_HOURS = 4;
/** "Any time" or no window: the team starts at the start of the working day. */
export const DAY_START = "08:00";
const LATEST_END = "21:00";

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** "Morning (8am–12pm)" → 08:00. Unknown or "Any time" → the start of the working day. */
export function windowStart(timeWindow: string | null | undefined): string {
  const m = (timeWindow ?? "").match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*[–—-]/i);
  if (!m) return DAY_START;
  let h = Number(m[1]) % 12;
  if (m[3].toLowerCase() === "pm") h += 12;
  return hhmm(h * 60 + Number(m[2] ?? 0));
}

/** On-site time for each cleaner, and how many cleaners the job needs. */
export function jobSize(breakdown: { durationHours?: number; team?: number } | null | undefined): { minutes: number; team: number; estimated: boolean } {
  const hours = breakdown?.durationHours && breakdown.durationHours > 0 ? breakdown.durationHours : null;
  const team = breakdown?.team && breakdown.team > 0 ? Math.min(Math.floor(breakdown.team), 6) : 1;
  // Rounded up to the next half hour so the shift is never shorter than the job.
  const minutes = Math.min(MAX_DAY_MIN, Math.ceil(((hours ?? DEFAULT_JOB_HOURS) * 60) / 30) * 30);
  return { minutes, team, estimated: hours === null };
}

/** The shift a job needs: it starts when the customer's window opens. */
export function jobSlot(timeWindow: string | null | undefined, minutes: number): { start: string; end: string } {
  const start = windowStart(timeWindow);
  const end = Math.min(toMinutes(start) + minutes, toMinutes(LATEST_END));
  return { start, end: hhmm(end) };
}

export type Busy = { start: string; end: string; area: string };
export type Candidate = { id: string; employeeNo: string; dayShifts: Busy[]; weekMinutes: number };

const span = (b: { start: string; end: string }) => toMinutes(b.end) - toMinutes(b.start);

/** Free for the whole slot, with travel time either side, and under the daily limit. */
export function isFree(c: Candidate, slot: { start: string; end: string }): boolean {
  const s = toMinutes(slot.start) - TRAVEL_BUFFER_MIN, e = toMinutes(slot.end) + TRAVEL_BUFFER_MIN;
  if (c.dayShifts.some((b) => toMinutes(b.start) < e && s < toMinutes(b.end))) return false;
  return c.dayShifts.reduce((t, b) => t + span(b), 0) + span(slot) <= MAX_DAY_MIN;
}

/**
 * Picks up to `team` free cleaners. Preference: someone already working in the
 * same area that day (less travel), then whoever has the fewest hours that
 * week (fair shares), then the lowest employee number (stable order).
 */
export function pickCleaners(cands: Candidate[], slot: { start: string; end: string }, area: string, team: number): Candidate[] {
  const a = area.trim().toLowerCase();
  const near = (c: Candidate) => (c.dayShifts.some((b) => b.area.trim().toLowerCase() === a) ? 0 : 1);
  return cands
    .filter((c) => isFree(c, slot))
    .sort((x, y) => near(x) - near(y) || x.weekMinutes - y.weekMinutes || x.employeeNo.localeCompare(y.employeeNo))
    .slice(0, team);
}

/** Whether what the customer has paid releases the job to the scheduler. */
export function depositSatisfied(paidCents: number, depositCents: number | null | undefined): boolean {
  return depositCents ? paidCents >= depositCents : paidCents > 0;
}
