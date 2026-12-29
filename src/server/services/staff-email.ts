import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { audit } from "../audit";
import { rateLimit } from "../ratelimit";
import { brandedEmail } from "../notify/email";
import { DomainError } from "./commerce";
import type { SessionUser } from "../auth/session";
import { ALLOWED_TYPES, EMAIL_LIMITS, mailboxesFor, parseRecipients } from "@/lib/staff-email";

export type StaffEmailInput = { from: string; to: string; cc: string; subject: string; body: string; files: File[] };

/** The email as the recipient sees it: AUVIRA layout, message, then the sender's signature. */
export function staffEmailHtml(p: { subject: string; body: string; senderName: string; mailboxLabel: string; address: string }) {
  const paragraphs = p.body.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  paragraphs.push(`Kind regards,\n${p.senderName}\n${p.mailboxLabel} · ${p.address}`);
  return brandedEmail({ preheader: paragraphs[0]?.slice(0, 110) ?? p.subject, heading: p.subject, paragraphs });
}

export async function sendStaffEmail(u: SessionUser, input: StaffEmailInput) {
  const box = mailboxesFor(u.roles).find((m) => m.address === input.from);
  if (!box) throw new DomainError("You can't send from that address.");
  const to = parseRecipients(input.to), cc = parseRecipients(input.cc);
  if (to.bad.length || cc.bad.length) throw new DomainError(`Check these addresses: ${[...to.bad, ...cc.bad].join(", ")}`);
  if (!to.ok.length) throw new DomainError("Add at least one recipient.");
  if (to.ok.length + cc.ok.length > EMAIL_LIMITS.recipients) throw new DomainError(`Send to at most ${EMAIL_LIMITS.recipients} people at once.`);
  const subject = input.subject.replace(/[\r\n]+/g, " ").trim();
  if (!subject || subject.length > 200) throw new DomainError("Write a subject of up to 200 characters.");
  if (!input.body.trim() || input.body.length > 20000) throw new DomainError("Write a message of up to 20,000 characters.");
  if (/\[(name|number|amount|reference|document)\]/i.test(subject + input.body)) throw new DomainError("Replace the [bracketed] parts of the template before sending.");
  const files = input.files.filter((f) => f.size > 0);
  if (files.length > EMAIL_LIMITS.files) throw new DomainError(`Attach at most ${EMAIL_LIMITS.files} files.`);
  if (files.some((f) => !ALLOWED_TYPES.test(f.name))) throw new DomainError("Attach PDF, image, Word, Excel, CSV or text files only.");
  if (files.reduce((s, f) => s + f.size, 0) > EMAIL_LIMITS.totalBytes) throw new DomainError("Attachments must be 8 MB or less in total.");

  const rl = await rateLimit(`staff-email:${u.id}`, EMAIL_LIMITS.perHour, 3600);
  if (!rl.ok) throw new DomainError(`You've reached ${EMAIL_LIMITS.perHour} emails this hour. Try again in ${Math.ceil(rl.retryAfter / 60)} minutes.`);

  const senderName = u.name?.trim() || box.label;
  const html = staffEmailHtml({ subject, body: input.body, senderName, mailboxLabel: box.label, address: box.address });
  const text = `${input.body.trim()}\n\nKind regards,\n${senderName}\n${box.label} · ${box.address}`;
  const attachments = await Promise.all(files.map(async (f) => ({ filename: f.name.replace(/[^\w.\- ()]/g, "_"), content: Buffer.from(await f.arrayBuffer()).toString("base64") })));

  let status = "simulated", providerRef: string | null = null;
  if (process.env.RESEND_API_KEY) {
    try {
      const r = await fetch(`${process.env.RESEND_API_BASE ?? "https://api.resend.com"}/emails`, {
        method: "POST",
        signal: AbortSignal.timeout(20_000),
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: `${box.label} <${box.address}>`, to: to.ok, cc: cc.ok.length ? cc.ok : undefined, reply_to: box.address, subject, html, text, attachments: attachments.length ? attachments : undefined }),
      });
      const j = (await r.json().catch(() => ({}))) as { id?: string; message?: string };
      status = r.ok ? "sent" : "failed";
      providerRef = (r.ok ? j.id : j.message ?? `HTTP ${r.status}`) ?? null;
    } catch (e) {
      status = "failed";
      providerRef = (e as Error).message;
    }
  }
  const db = await getDb();
  const [row] = await db
    .insert(schema.staffEmails)
    .values({ senderUserId: u.id, senderName, fromAddress: box.address, toAddresses: to.ok.join(", "), ccAddresses: cc.ok.join(", ") || null, subject, body: input.body, attachmentNames: attachments.map((a) => a.filename).join(", ") || null, status, providerRef })
    .returning({ id: schema.staffEmails.id });
  await audit(u, "staff_email_sent", "staff_email", row.id, { from: box.address, to: to.ok.length, cc: cc.ok.length, attachments: attachments.length, status });
  if (status === "failed") throw new DomainError(`The email could not be sent: ${providerRef}. It has been logged; try again.`);
  return { status };
}

/** Super admins see everyone's sent mail; others see their own. */
export async function sentEmails(u: SessionUser) {
  const db = await getDb();
  const q = db.select().from(schema.staffEmails).orderBy(desc(schema.staffEmails.createdAt)).limit(50);
  return u.roles.includes("super_admin") ? q : db.select().from(schema.staffEmails).where(eq(schema.staffEmails.senderUserId, u.id)).orderBy(desc(schema.staffEmails.createdAt)).limit(50);
}
