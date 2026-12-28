import { eq } from "drizzle-orm";
import "server-only";
import { getDb, schema } from "../db";
import { emailFor } from "./email";

/**
 * Notification providers behind one interface. Every message is also stored
 * in `notifications` (outbox + in-app feed). Without credentials a channel is
 * "simulated": stored and shown in-app, never sent.
 */
export type Channel = "sms" | "email" | "whatsapp" | "in_app";
export type Attachment = { filename: string; content: Uint8Array };
type Msg = {
  userId?: string | null;
  to?: string | null;
  channel: Channel;
  template: string;
  subject?: string;
  body: string;
  /** Email only: rich version of `body`, file attachments and a reply-to address. */
  html?: string;
  attachments?: Attachment[];
  replyTo?: string | null;
  /** One-time codes: shown large in the email, never stored in the outbox. */
  code?: string;
  minutes?: number;
};

interface Provider {
  send(m: Msg): Promise<{ ok: boolean; ref?: string; error?: string }>;
}

const resend: Provider = {
  async send(m) {
    const from = process.env.EMAIL_FROM ?? "AUVIRA <onboarding@resend.dev>";
    const r = await fetch(
      `${process.env.RESEND_API_BASE ?? "https://api.resend.com"}/emails`,
      {
        signal: AbortSignal.timeout(15_000),
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: m.to,
          subject: m.subject ?? "AUVIRA",
          text: m.body,
          ...(m.html ? { html: m.html } : {}),
          ...(m.replyTo ? { reply_to: m.replyTo } : {}),
          ...(m.attachments?.length
            ? {
                attachments: m.attachments.map((a) => ({
                  filename: a.filename,
                  content: Buffer.from(a.content).toString("base64"),
                })),
              }
            : {}),
        }),
      },
    );
    const j = (await r.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };
    return r.ok
      ? { ok: true, ref: j.id }
      : { ok: false, error: j.message ?? `HTTP ${r.status}` };
  },
};

const africasTalking: Provider = {
  async send(m) {
    const base =
      process.env.AT_USERNAME === "sandbox"
        ? "https://api.sandbox.africastalking.com"
        : "https://api.africastalking.com";
    const body = new URLSearchParams({
      username: process.env.AT_USERNAME!,
      to: m.to!,
      message: m.body,
    });
    if (process.env.AT_SENDER_ID) body.set("from", process.env.AT_SENDER_ID);
    const r = await fetch(`${base}/version1/messaging`, {
      signal: AbortSignal.timeout(15_000),
      method: "POST",
      headers: {
        apiKey: process.env.AT_API_KEY!,
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    return atResult(r.status, await r.json().catch(() => null));
  },
};

type AtRecipient = {
  status?: string;
  statusCode?: number;
  messageId?: string;
  cost?: string;
};
/**
 * Africa's Talking answers 201 even when the message itself is refused (no airtime, blocked number,
 * DND), so the per-recipient status decides: 100 processed, 101 sent, 102 queued are success.
 */
export function atResult(
  httpStatus: number,
  json: unknown,
): { ok: boolean; ref?: string; error?: string } {
  const data = (
    json as {
      SMSMessageData?: { Message?: string; Recipients?: AtRecipient[] };
    } | null
  )?.SMSMessageData;
  const rec = data?.Recipients?.[0];
  if (httpStatus >= 300 || !rec)
    return { ok: false, error: data?.Message || `HTTP ${httpStatus}` };
  if (rec.statusCode != null && [100, 101, 102].includes(rec.statusCode))
    return { ok: true, ref: rec.messageId };
  return {
    ok: false,
    error: `${rec.status ?? "Failed"}${rec.statusCode != null ? ` (${rec.statusCode})` : ""}`,
  };
}

function providerFor(channel: Channel): Provider | null {
  // EMAIL_SENDING=paused keeps email simulated (e.g. until the sending domain is verified in Resend).
  if (
    channel === "email" &&
    process.env.RESEND_API_KEY &&
    process.env.EMAIL_SENDING !== "paused"
  )
    return resend;
  if (channel === "sms" && process.env.AT_API_KEY && process.env.AT_USERNAME)
    return africasTalking;
  // WhatsApp Business API: awaiting credentials (WHATSAPP_TOKEN) — simulated until then.
  return null;
}

async function supportEmail(): Promise<string | null> {
  try {
    const { getBusiness } = await import("../business");
    return (await getBusiness()).str("SUPPORT_EMAIL") ?? null;
  } catch {
    return null;
  }
}

export function channelLive(channel: Channel): boolean {
  return providerFor(channel) !== null;
}

export async function notify(
  m: Msg,
): Promise<{ status: string; error?: string }> {
  const db = await getDb();
  let status = "simulated";
  let providerRef: string | undefined;
  if (m.channel === "email" && !m.html) {
    const e = emailFor(m.template, m.subject ?? "AUVIRA", m.body, {
      code: m.code,
      minutes: m.minutes,
    });
    m = { ...m, subject: e.subject, html: e.html, body: e.text };
  }
  if (m.channel === "email" && m.replyTo === undefined)
    m = { ...m, replyTo: await supportEmail() };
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
  const { userId, to, channel, template } = m;
  // Never keep a one-time code in the outbox.
  const redact = (t?: string) =>
    m.code && t ? t.split(m.code).join("••••••") : t;
  const subject = redact(m.subject),
    body = redact(m.body)!;
  await db
    .insert(schema.notifications)
    .values({
      userId,
      to,
      channel,
      template,
      subject,
      body,
      status,
      providerRef,
    });
  return { status, error: status === "failed" ? providerRef : undefined };
}

/** Send to a user over their preferred channels + in-app. */
export async function notifyUser(
  user: {
    id: string;
    phone?: string | null;
    email?: string | null;
    notifySms?: boolean;
    notifyEmail?: boolean;
  },
  template: string,
  subject: string,
  body: string,
  opts: { email?: boolean } = {},
) {
  await notify({ userId: user.id, channel: "in_app", template, subject, body });
  if (user.phone && user.notifySms !== false)
    await notify({
      userId: user.id,
      to: user.phone,
      channel: "sms",
      template,
      body: `AUVIRA: ${body}`,
    });
  if (opts.email !== false && user.email && user.notifyEmail !== false)
    await notify({
      userId: user.id,
      to: user.email,
      channel: "email",
      template,
      subject,
      body,
    });
}

/** Looks up an account's phone, email and preferences, then sends in-app plus email/SMS. */
export async function notifyAccount(
  userId: string,
  template: string,
  subject: string,
  body: string,
) {
  const db = await getDb();
  const [u] = await db
    .select({
      id: schema.users.id,
      phone: schema.users.phone,
      email: schema.users.email,
      notifySms: schema.users.notifySms,
      notifyEmail: schema.users.notifyEmail,
    })
    .from(schema.users)
    .where(eq(schema.users.id, userId));
  if (!u) return notify({ userId, channel: "in_app", template, subject, body });
  return notifyUser(u, template, subject, body);
}
