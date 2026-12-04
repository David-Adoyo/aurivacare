import { callbackSecret } from "@/server/payments/provider";
import { handleMpesaCallback, type StkCallback } from "@/server/services/commerce";
import { safeEqual } from "@/server/crypto";

/**
 * Daraja STK Push callback. Daraja does not sign callbacks, so:
 *  1. the URL carries an HMAC-derived secret segment,
 *  2. optional source-IP allowlist (MPESA_ALLOWED_IPS, comma-separated),
 *  3. the payload must match a payment we created, for the exact amount,
 *  4. processing is idempotent and every delivery is logged.
 */
export async function POST(req: Request, { params }: { params: Promise<{ secret: string }> }) {
  const { secret } = await params;
  if (!safeEqual(secret, callbackSecret())) return new Response("Not found", { status: 404 });
  const allow = process.env.MPESA_ALLOWED_IPS?.split(",").map((s) => s.trim()).filter(Boolean);
  if (allow?.length) {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    if (!allow.includes(ip)) return new Response("Forbidden", { status: 403 });
  }
  let body: StkCallback;
  try {
    body = (await req.json()) as StkCallback;
  } catch {
    return Response.json({ ResultCode: 1, ResultDesc: "Bad JSON" }, { status: 400 });
  }
  await handleMpesaCallback(body, "mpesa_daraja");
  // Always acknowledge so Daraja does not retry; the outcome is in payment_events.
  return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
}
