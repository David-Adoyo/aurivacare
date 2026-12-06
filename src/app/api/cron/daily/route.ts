import { runDaily } from "@/server/services/jobflow";
import { safeEqual } from "@/server/crypto";

/**
 * Daily job messages (visit reminders, balance requests, deposit nudges,
 * expired quotes, review catch-up). Vercel Cron calls this once a day with
 * "Authorization: Bearer $CRON_SECRET"; anyone else gets 401.
 */
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  if (!safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) return new Response("Unauthorized", { status: 401 });
  return Response.json({ ok: true, ...(await runDaily()) });
}
