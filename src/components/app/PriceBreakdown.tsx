import type { PriceResult } from "@/lib/pricing";

const kes = (n: number) => `KES ${n.toLocaleString("en-KE")}`;

/** The pricing engine's lines, team estimate and any reasons for a staff check. */
export function PriceBreakdown({ p, showReview = true, dark = false }: { p: PriceResult; showReview?: boolean; dark?: boolean }) {
  const soft = dark ? "text-paper/75" : "text-ink-soft";
  return (
    <div className="text-sm">
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
        {p.lines.map((l) => (
          <div key={l.label} className="contents">
            <dt className={soft}>{l.label}</dt>
            <dd className="text-right tabular-nums">{kes(l.kes)}</dd>
          </div>
        ))}
        <dt className={`mt-1 border-t pt-1.5 font-semibold ${dark ? "border-white/20" : "border-line"}`}>Total</dt>
        <dd className={`mt-1 border-t pt-1.5 text-right font-semibold tabular-nums ${dark ? "border-white/20" : "border-line"}`}>{kes(p.totalKes)}</dd>
      </dl>
      <p className={`mt-2 text-xs ${soft}`}>
        Team of {p.team} for about {p.durationHours} hour{p.durationHours === 1 ? "" : "s"} ({p.hours} cleaner-hours).
      </p>
      {showReview && p.review.length > 0 && (
        <p className={`mt-2 text-xs ${dark ? "text-lime" : "text-danger"}`}>Needs a check: {p.review.join("; ")}.</p>
      )}
    </div>
  );
}
