import "server-only";
import { getDb, schema } from "../db";

/**
 * Notification providers behind one interface. Every message is also stored
 * in `notifications` (outbox + in-app feed). Without credentials a channel is
 * "simulated": stored and shown in-app, never sent.
 */
export type Channel = "sms" | "email" | "whatsapp" | "in_app";
type Msg = { userId?: string | null; to?: string | null; channel: Channel; template: string; subject?: string; body: string };

interface Provider {
  send(m: Msg): Promise<{ ok: boolean; ref?: string; error?: string }>;
}

const resend: Provider = {
  async send(m) {
    const from = process.env.EMAIL_FROM ?? "AUVIRA <onboarding@resend.dev>";
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: m.to, subject: m.subject ?? "AUVIRA", text: m.body }),
    });
    const j = (await r.json().catch(() => ({}))) as { id?: string; message?: string };
    return r.ok ? { ok: true, ref: j.id } : { ok: false, error: j.message ?? `HTTP ${r.status}` };
  },
};

const africasTalking: Provider = {
  async send(m) {
    const base = process.env.AT_USERNAME === "sandbox" ? "https://api.sandbox.africastalking.com" : "https://api.africastalking.com";
    const body = new URLSearchParams({ username: process.env.AT_USERNAME!, to: m.to!, message: m.body });
    if (process.env.AT_SENDER_ID) body.set("from", process.env.AT_SENDER_ID);
    const r = await fetch(`${base}/version1/messaging`, {
      method: "POST",
      headers: { apiKey: process.env.AT_API_KEY!, Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    return r.ok ? { ok: true } : { ok: false, error: `HTTP ${r.status}` };
  },
};

function providerFor(channel: Channel): Provider | null {
  // EMAIL_SENDING=paused keeps email simulated (e.g. until the sending domain is verified in Resend).
  if (channel === "email" && process.env.RESEND_API_KEY && process.env.EMAIL_SENDING !== "paused") return resend;
  if (channel === "sms" && process.env.AT_API_KEY && process.env.AT_USERNAME) return africasTalking;
  // WhatsApp Business API: awaiting credentials (WHATSAPP_TOKEN) — simulated until then.
  return null;
}

export function channelLive(channel: Channel): boolean {
  return providerFor(channel) !== null;
}

export async function notify(m: Msg): Promise<{ status: string }> {
  const db = await getDb();
  let status = "simulated";
  let providerRef: string | undefined;
  const p = m.to ? providerFor(m.channel) : null;
  if (p) {
    try {
      const r = await p.send(m);
      status = r.ok ? "sent" : "failed";
      providerRef = r.ref ?? r.error;
    } catch (e) {
      status = "failed";
      providerRef = (e as Error).message;
    }
  } else if (m.channel === "in_app") status = "sent";
  await db.insert(schema.notifications).values({ ...m, status, providerRef });
  return { status };
}

/** Send to a user over their preferred channels + in-app. */
export async function notifyUser(
  user: { id: string; phone?: string | null; email?: string | null; notifySms?: boolean; notifyEmail?: boolean },
  template: string,
  subject: string,
  body: string,
) {
  await notify({ userId: user.id, channel: "in_app", template, subject, body });
  if (user.phone && user.notifySms !== false) await notify({ userId: user.id, to: user.phone, channel: "sms", template, body: `AUVIRA: ${body}` });
  if (user.email && user.notifyEmail !== false) await notify({ userId: user.id, to: user.email, channel: "email", template, subject, body });
}
