/** Regular cleaning contracts: options shared by the forms, pages and documents. */

export const CONTRACT_SERVICES = [
  "regular-cleaning",
  "office-cleaning",
  "retail-cleaning",
  "school-cleaning",
  "clinic-cleaning",
  "airbnb-turnover",
  "serviced-apartment-cleaning",
  "laundry-and-ironing",
  "compound-cleaning",
  "garden-maintenance",
  "lawn-mowing",
  "window-cleaning",
] as const;

export const CONTRACT_FREQUENCIES = [
  { value: "weekdays", label: "Every weekday (Mon–Fri)", perMonth: 21.7, days: 5 },
  { value: "three_weekly", label: "Three times a week", perMonth: 13, days: 3 },
  { value: "twice_weekly", label: "Twice a week", perMonth: 8.7, days: 2 },
  { value: "weekly", label: "Once a week", perMonth: 4.3, days: 1 },
  { value: "fortnightly", label: "Every two weeks", perMonth: 2.2, days: 1 },
  { value: "monthly", label: "Once a month", perMonth: 1, days: 1 },
] as const;
export type ContractFrequency = (typeof CONTRACT_FREQUENCIES)[number]["value"];
export const frequencyOf = (v: string) => CONTRACT_FREQUENCIES.find((f) => f.value === v);

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export const CONTRACT_TERMS = [
  { value: "3", label: "3 months" },
  { value: "6", label: "6 months" },
  { value: "12", label: "12 months" },
] as const;

export const ACCESS_OPTIONS = [
  { value: "owner_present", label: "I will be there for each visit" },
  { value: "onsite_contact", label: "Someone I name will be there for each visit" },
  { value: "caretaker", label: "A caretaker, guard or reception lets the team in" },
] as const;
export const accessLabel = (v: string) => ACCESS_OPTIONS.find((a) => a.value === v)?.label ?? v;

export const CONTRACT_STATUS_LABEL: Record<string, string> = {
  requested: "Being prepared",
  offered: "Ready to review",
  active: "Active",
  paused: "Paused",
  declined: "Declined",
  cancelled: "Cancelled",
  ended: "Ended",
};

/** Estimated monthly fee: visit price × average visits a month, rounded to the shilling. */
export const monthlyFromVisit = (visitCents: number, frequency: string) => Math.round((visitCents * (frequencyOf(frequency)?.perMonth ?? 1)) / 100) * 100;

/** End date for a term, the day before the same date N months later (YYYY-MM-DD). */
export function termEnd(start: string, months: number): string {
  const [y, m, d] = start.split("-").map(Number);
  const end = new Date(Date.UTC(y, m - 1 + months, d));
  end.setUTCDate(end.getUTCDate() - 1);
  return end.toISOString().slice(0, 10);
}
