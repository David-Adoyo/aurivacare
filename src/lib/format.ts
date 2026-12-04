/** Shared formatting + validation helpers (client and server). */

/** Normalise Kenyan numbers (07…, 01…, 7…, 254…, +254…) to E.164. Returns null if invalid. */
export function normalisePhone(input: string): string | null {
  const d = input.replace(/[\s\-().]/g, "");
  let n: string;
  if (/^\+254\d{9}$/.test(d)) n = d;
  else if (/^254\d{9}$/.test(d)) n = `+${d}`;
  else if (/^0[17]\d{8}$/.test(d)) n = `+254${d.slice(1)}`;
  else if (/^[17]\d{8}$/.test(d)) n = `+254${d}`;
  else return null;
  return /^\+254[17]\d{8}$/.test(n) ? n : null;
}

export function maskPhone(e164: string | null | undefined): string {
  if (!e164) return "—";
  return `${e164.slice(0, 5)} ••• ${e164.slice(-3)}`;
}

export function maskEmail(email: string | null | undefined): string {
  if (!email) return "—";
  const [u, d] = email.split("@");
  return `${u.slice(0, 1)}•••@${d}`;
}

/** KES 4,500 (amount in cents). Shows decimals only when non-zero. */
export function formatKES(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "Price on quote";
  const v = cents / 100;
  return `KES ${v.toLocaleString("en-KE", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export function kesToCents(kes: string | number): number {
  const n = typeof kes === "number" ? kes : Number(String(kes).replace(/[^\d.]/g, ""));
  return Math.round(n * 100);
}

const TZ = "Africa/Nairobi";
export function formatDate(d: Date | string | null | undefined, withTime = false): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d.length === 10 ? `${d}T00:00:00+03:00` : d) : d;
  return date.toLocaleString("en-GB", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

/** Today's date (YYYY-MM-DD) in Nairobi. */
export function todayNairobi(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toLocaleDateString("en-CA", { timeZone: TZ });
}

export function humanise(s: string): string {
  return s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}
