/** AUVIRA CARE "A" mark: rounded-apex A with a swoosh (from the brand favicon). */
export function Mark({ className = "", a = "#101c2c", swoosh = "#c3d12e" }: { className?: string; a?: string; swoosh?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden focusable="false">
      <path fill={a} d="M3 97 39.6 10.4C42 4.6 45.6 2 50 2s8 2.6 10.4 8.4L97 97H72.5L55.6 54.5Q50 38 44.4 54.5L27.5 97Z" />
      <path fill={swoosh} d="M35 70Q50 83 65 70Q50 95 35 70Z" />
    </svg>
  );
}

/** Mark + tracked capitals. `tone="light"` for dark backgrounds. */
export function Wordmark({ className = "", tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-[0.5em] whitespace-nowrap font-sans font-extrabold tracking-[0.22em] ${className}`}>
      <Mark className="h-[1.45em] w-[1.45em]" a={tone === "light" ? "#ffffff" : "#101c2c"} />
      <span>
        AUVIRA{" "}
        <span className="font-display text-[1.14em] font-normal italic leading-none tracking-[0.02em] opacity-85">Care</span>
      </span>
    </span>
  );
}
