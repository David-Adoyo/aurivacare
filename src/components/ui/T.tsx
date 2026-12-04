import { isProduction, tokenString, type TokenKey } from "@/config/business";

/**
 * Renders a business token. Unset tokens show as a visible {{TOKEN}} pill in
 * non-production builds so gaps are obvious; in production they render the
 * fallback (or nothing).
 */
export function T({ k, fallback = null }: { k: TokenKey; fallback?: React.ReactNode }) {
  const v = tokenString(k);
  if (v) return <>{v}</>;
  if (isProduction) return <>{fallback}</>;
  return (
    <span
      className="inline-block rounded-full border border-dashed border-current/50 px-2 py-px font-mono text-[0.72em] tracking-normal normal-case opacity-80"
      title={`Unresolved token: set ${k} in src/config/business.ts`}
    >
      {`{{${k}}}`}
    </span>
  );
}
