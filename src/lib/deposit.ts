/**
 * Standard deposit: a set percentage of the agreed total, rounded up to whole
 * shillings and never more than the total. 0% means no deposit.
 */
export function standardDeposit(totalCents: number, percent: number): number | null {
  if (!Number.isFinite(totalCents) || totalCents <= 0 || !Number.isFinite(percent) || percent <= 0) return null;
  const p = Math.min(percent, 100);
  return Math.min(totalCents, Math.ceil((totalCents * p) / 100 / 100) * 100);
}

/** A deposit staff typed wins; blank (null/undefined) falls back to the standard percentage. */
export function resolveDeposit(totalCents: number, typed: number | null | undefined, percent: number): number | null {
  return typed === null || typed === undefined ? standardDeposit(totalCents, percent) : typed;
}
