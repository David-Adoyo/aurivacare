import { isProduction, type TokenKey } from "@/config/business";
import { getBusiness } from "@/server/business";

/**
 * Renders a business value from Admin → Settings. Unset values show as a
 * visible {{TOKEN}} pill in non-production builds so gaps are obvious; in
 * production they render the fallback (or nothing).
 */
export async function T({ k, fallback = null }: { k: TokenKey; fallback?: React.ReactNode }) {
  const v = (await getBusiness()).str(k);
  if (v) return <>{v}</>;
  if (isProduction) return <>{fallback}</>;
  return (
    <span
      className="inline-block rounded-full border border-dashed border-current/50 px-2 py-px font-mono text-[0.72em] tracking-normal normal-case opacity-80"
      title={`Not set yet: add it in Admin → Settings`}
    >
      {`{{${k}}}`}
    </span>
  );
}
