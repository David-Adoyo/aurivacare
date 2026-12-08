import Link from "next/link";

/** What the re-clean promise does not cover. One wording, shown everywhere the promise is. */
export const PROMISE_EXCLUSIONS = [
  "tasks that weren't booked;",
  "permanent stains or wear that cleaning can't remove;",
  "areas the cleaner couldn't reach or was asked to leave;",
  "mess made after the clean;",
  "reports made after 24 hours.",
];

export function PromiseDisclaimer({ compact = false, link = false, className = "" }: { compact?: boolean; link?: boolean; className?: string }) {
  return (
    <aside role="note" aria-label="Disclaimer" className={`rounded-[20px] border-l-4 border-navy bg-paper p-5 ring-1 ring-line ${className}`}>
      <p className={`label ${compact ? "text-[0.7rem]" : ""} text-ink-soft`}>Disclaimer</p>
      <p className={`mt-2 font-semibold ${compact ? "text-sm" : "text-[1rem]"}`}>The re-clean promise does not cover:</p>
      <ul className={`mt-2 grid list-disc gap-1 pl-5 leading-relaxed ${compact ? "text-sm text-ink-soft" : "text-[0.98rem]"}`}>
        {PROMISE_EXCLUSIONS.map((x) => <li key={x}>{x}</li>)}
      </ul>
      {link && <Link href="/our-promise" className="mt-3 inline-block text-sm font-semibold underline underline-offset-4">Read the full promise</Link>}
    </aside>
  );
}
