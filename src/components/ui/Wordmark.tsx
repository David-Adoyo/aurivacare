/** AUVIRA wordmark: tracked sans capitals with a lime full stop. */
export function Wordmark({ className = "", dot = "bg-lime" }: { className?: string; dot?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-[0.18em] font-sans font-extrabold tracking-[0.22em] ${className}`}>
      AUVIRA
      <span aria-hidden className={`inline-block size-[0.42em] translate-y-[-0.02em] rounded-full ${dot}`} />
    </span>
  );
}
