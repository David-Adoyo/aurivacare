import { describe, expect, it } from "vitest";
import { assignedMinutes, awaitingHours, formatMinutes, mondayOf, nairobiInstant, overlaps, period, totals, workedMinutes, type ShiftLike } from "@/lib/hours";

const base: ShiftLike = { date: "2026-12-07", start: "08:00", end: "16:30", status: "scheduled", breakMinutes: 30, clockInAt: null, clockOutAt: null };

describe("shift hours", () => {
  it("assigned = planned span less the break; cancelled counts nothing", () => {
    expect(assignedMinutes(base)).toBe(480);
    expect(assignedMinutes({ ...base, status: "cancelled" })).toBe(0);
    expect(assignedMinutes({ ...base, end: "07:00" })).toBe(0);
  });
  it("worked = clock-out less clock-in less the break, only once clocked out", () => {
    const s = { ...base, status: "completed", clockInAt: nairobiInstant("2026-12-07", "08:05"), clockOutAt: nairobiInstant("2026-12-07", "16:20") };
    expect(workedMinutes(s)).toBe(465);
    expect(workedMinutes({ ...s, clockOutAt: null })).toBe(0);
    expect(workedMinutes({ ...s, status: "no_show" })).toBe(0);
  });
  it("Nairobi times are UTC+3", () => {
    expect(nairobiInstant("2026-12-07", "08:00").toISOString()).toBe("2026-12-07T05:00:00.000Z");
  });
  it("flags past shifts with no hours", () => {
    expect(awaitingHours(base, "2026-12-08")).toBe(true);
    expect(awaitingHours(base, "2026-12-07")).toBe(false);
    expect(awaitingHours({ ...base, status: "no_show" }, "2026-12-08")).toBe(false);
  });
  it("totals add up", () => {
    const done = { ...base, status: "completed", clockInAt: nairobiInstant(base.date, "08:00"), clockOutAt: nairobiInstant(base.date, "16:30") };
    const t = totals([base, done, { ...base, status: "cancelled" }, { ...base, status: "no_show" }], "2026-12-08");
    expect(t).toEqual({ shifts: 3, assigned: 1440, worked: 480, completed: 1, noShows: 1, awaiting: 1 });
    expect(formatMinutes(t.assigned)).toBe("24h");
    expect(formatMinutes(465)).toBe("7h 45m");
  });
});

describe("dates", () => {
  it("finds the Monday", () => {
    expect(mondayOf("2026-12-05")).toBe("2026-11-30"); // Saturday
    expect(mondayOf("2026-12-07")).toBe("2026-12-07");
    expect(mondayOf("2026-12-13")).toBe("2026-12-07"); // Sunday
  });
  it("builds periods", () => {
    expect(period("week", "2026-12-05")).toMatchObject({ from: "2026-11-30", to: "2026-12-06" });
    expect(period("month", "2026-12-05")).toMatchObject({ from: "2026-12-01", to: "2026-12-31" });
    expect(period("last_month", "2026-03-10")).toMatchObject({ from: "2026-02-01", to: "2026-02-28" });
    expect(period("custom", "2026-12-05", "2026-12-10", "2026-12-01").key).toBe("week");
  });
  it("detects overlaps", () => {
    expect(overlaps("08:00", "12:00", "11:00", "14:00")).toBe(true);
    expect(overlaps("08:00", "12:00", "12:00", "14:00")).toBe(false);
  });
});
