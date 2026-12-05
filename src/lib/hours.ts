/**
 * Shift hours. Dates are Nairobi calendar days (YYYY-MM-DD) and times are
 * HH:MM in Nairobi (UTC+3, no daylight saving). All maths is in minutes.
 */

export type ShiftLike = {
  date: string;
  start: string;
  end: string;
  status: string;
  breakMinutes: number;
  clockInAt: Date | string | null;
  clockOutAt: Date | string | null;
};

/** Shifts that never count toward assigned hours. */
export const VOID_STATUSES = ["cancelled"] as const;

export const toMinutes = (hhmm: string) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
};

/** The instant a Nairobi date + time refers to. */
export const nairobiInstant = (date: string, hhmm: string) => new Date(`${date}T${hhmm.padStart(5, "0")}:00+03:00`);

/** Planned length of a shift, less its break. Cancelled shifts are 0. */
export function assignedMinutes(s: Pick<ShiftLike, "start" | "end" | "status" | "breakMinutes">): number {
  if ((VOID_STATUSES as readonly string[]).includes(s.status)) return 0;
  const span = toMinutes(s.end) - toMinutes(s.start);
  if (!Number.isFinite(span) || span <= 0) return 0;
  return Math.max(0, span - (s.breakMinutes || 0));
}

/** Time actually worked: clock-out minus clock-in, less the break. 0 until clocked out. */
export function workedMinutes(s: Pick<ShiftLike, "clockInAt" | "clockOutAt" | "breakMinutes" | "status">): number {
  if (s.status === "cancelled" || s.status === "no_show" || !s.clockInAt || !s.clockOutAt) return 0;
  const span = Math.round((new Date(s.clockOutAt).getTime() - new Date(s.clockInAt).getTime()) / 60000);
  if (!Number.isFinite(span) || span <= 0) return 0;
  return Math.max(0, span - (s.breakMinutes || 0));
}

/** A past, uncancelled shift with no recorded hours: someone has to fill them in. */
export function awaitingHours(s: ShiftLike, today: string): boolean {
  return s.date < today && (s.status === "scheduled" || s.status === "in_progress") && !s.clockOutAt;
}

export type HoursTotals = { shifts: number; assigned: number; worked: number; completed: number; noShows: number; awaiting: number };

export function totals(list: ShiftLike[], today: string): HoursTotals {
  const t: HoursTotals = { shifts: 0, assigned: 0, worked: 0, completed: 0, noShows: 0, awaiting: 0 };
  for (const s of list) {
    if (s.status !== "cancelled") t.shifts++;
    t.assigned += assignedMinutes(s);
    t.worked += workedMinutes(s);
    if (s.status === "completed") t.completed++;
    if (s.status === "no_show") t.noShows++;
    if (awaitingHours(s, today)) t.awaiting++;
  }
  return t;
}

/** 450 → "7h 30m"; 0 → "0h". */
export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return m ? `${h}h ${String(m).padStart(2, "0")}m` : `${h}h`;
}

/** Decimal hours for CSV: 450 → "7.50". */
export const decimalHours = (min: number) => (min / 60).toFixed(2);

const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export { addDays };

/** Monday of the week containing `date`. */
export function mondayOf(date: string): string {
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(date, -((dow + 6) % 7));
}

export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i));

export const isDate = (s: string | undefined | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
export const isTime = (s: string | undefined | null): s is string => !!s && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Named reporting periods, inclusive. */
export function period(name: string | undefined, today: string, from?: string, to?: string): { key: string; label: string; from: string; to: string } {
  const month = today.slice(0, 7);
  const monthEnd = (ym: string) => addDays(`${addDays(`${ym}-01`, 32).slice(0, 7)}-01`, -1);
  switch (name) {
    case "last_week": {
      const m = addDays(mondayOf(today), -7);
      return { key: "last_week", label: "Last week", from: m, to: addDays(m, 6) };
    }
    case "month":
      return { key: "month", label: "This month", from: `${month}-01`, to: monthEnd(month) };
    case "last_month": {
      const lm = addDays(`${month}-01`, -1).slice(0, 7);
      return { key: "last_month", label: "Last month", from: `${lm}-01`, to: monthEnd(lm) };
    }
    case "custom":
      if (isDate(from) && isDate(to) && from <= to) return { key: "custom", label: `${from} to ${to}`, from, to };
    // falls through
    default: {
      const m = mondayOf(today);
      return { key: "week", label: "This week", from: m, to: addDays(m, 6) };
    }
  }
}

/** True if [aStart, aEnd) and [bStart, bEnd) overlap (HH:MM on the same day). */
export const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) => aStart < bEnd && bStart < aEnd;
