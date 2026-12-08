import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { getDb, schema } from "../db";
import { hmac, otpCode, safeEqual, sha256, token } from "../crypto";
import { rateLimit } from "../ratelimit";
import { audit } from "../audit";
import { welcomeEmail } from "../notify/email";
import { notify, channelLive } from "../notify";
import { can, isStaffRole, type Action, type Resource, type Role } from "./permissions";

const COOKIE = "auvira_session";
const SESSION_DAYS = 14;
const STAFF_SESSION_HOURS = 10;

export type SessionUser = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  roles: Role[];
  mfa: boolean;
  isDemo: boolean;
  notifySms: boolean;
  notifyEmail: boolean;
};

/** Current user for this request (memoised per request). */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (!raw) return null;
  // Session checks compare against the current time: always request-time, never prerendered.
  await connection();
  const db = await getDb();
  const [row] = await db
    .select({ s: schema.sessions, u: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, sha256(raw)), gt(schema.sessions.expiresAt, new Date())));
  if (!row) return null;
  const roles = await db.select({ role: schema.userRoles.role }).from(schema.userRoles).where(eq(schema.userRoles.userId, row.u.id));
  return {
    id: row.u.id,
    name: row.u.name,
    email: row.u.email,
    phone: row.u.phone,
    roles: roles.map((r) => r.role as Role),
    mfa: row.s.mfa,
    isDemo: row.u.isDemo,
    notifySms: row.u.notifySms,
    notifyEmail: row.u.notifyEmail,
  };
});

export async function createSession(userId: string, opts: { mfa?: boolean; staff?: boolean } = {}) {
  const db = await getDb();
  const t = token();
  const ms = opts.staff ? STAFF_SESSION_HOURS * 3600e3 : SESSION_DAYS * 86400e3;
  await db.insert(schema.sessions).values({ id: sha256(t), userId, mfa: !!opts.mfa, expiresAt: new Date(Date.now() + ms) });
  const jar = await cookies();
  jar.set(COOKIE, t, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ms / 1000,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (raw) {
    const db = await getDb();
    await db.delete(schema.sessions).where(eq(schema.sessions.id, sha256(raw)));
  }
  jar.delete(COOKIE);
}

export async function grantRole(userId: string, role: Role, by: string | null = null) {
  const db = await getDb();
  await db.insert(schema.userRoles).values({ userId, role, grantedBy: by }).onConflictDoNothing();
}

/* ───────────────────────── Guards ───────────────────────── */

export async function requireUser(next = "/login"): Promise<SessionUser> {
  const u = await getSession();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

export async function requireRole(role: Role, next: string): Promise<SessionUser> {
  const u = await getSession();
  if (!u) redirect(`/login?as=${role}&next=${encodeURIComponent(next)}`);
  if (!u.roles.includes(role)) redirect(`/login?as=${role}&next=${encodeURIComponent(next)}&reason=role`);
  return u;
}

export function staffRoles(u: SessionUser) {
  return u.roles.filter(isStaffRole);
}

/** Staff guard: staff role + completed MFA + permission. Throws (→ 403 page) if not allowed. */
export async function requireStaff(resource?: Resource, action: Action = "read"): Promise<SessionUser> {
  const u = await getSession();
  if (!u || staffRoles(u).length === 0) redirect("/login?as=staff");
  if (!u.mfa) redirect("/login?as=staff&reason=mfa");
  if (resource && !can(u.roles, resource, action)) {
    await audit({ id: u.id, roles: u.roles }, "access_denied", resource, null, { action });
    throw new ForbiddenError(`${resource}:${action}`);
  }
  return u;
}

export class ForbiddenError extends Error {
  constructor(what: string) {
    super(`Forbidden: ${what}`);
    this.name = "ForbiddenError";
  }
}

/* ───────────────────────── OTP ───────────────────────── */

export type OtpPurpose = "login" | "staff_mfa" | "staff_reset";

const OTP_TTL_MIN = 10;
const OTP_MAX_ATTEMPTS = 5;

/**
 * Issue a one-time code. Returns `sandboxCode` only when no live SMS/email
 * provider is configured and we are not in production, so previews work
 * end-to-end without credentials.
 */
export async function issueOtp(target: string, purpose: OtpPurpose): Promise<{ ok: true; sandboxCode?: string } | { ok: false; error: string }> {
  const rl = await rateLimit(`otp:${target}`, 5, 15 * 60);
  if (!rl.ok) return { ok: false, error: `Too many codes requested. Try again in ${Math.ceil(rl.retryAfter / 60)} minutes.` };
  const db = await getDb();
  const code = otpCode();
  await db.insert(schema.otpCodes).values({
    target,
    purpose,
    codeHash: hmac(`${target}:${code}`),
    expiresAt: new Date(Date.now() + OTP_TTL_MIN * 60e3),
  });
  const channel = target.includes("@") ? "email" : "sms";
  await notify({
    to: target,
    channel,
    template: `otp_${purpose}`,
    subject: "Your AUVIRA verification code",
    body: `Your AUVIRA code is ${code}. It expires in ${OTP_TTL_MIN} minutes. Never share it.`,
    code,
    minutes: OTP_TTL_MIN,
  });
  const sandbox = process.env.APP_ENV !== "production" && !channelLive(channel);
  return sandbox ? { ok: true, sandboxCode: code } : { ok: true };
}

export async function verifyOtp(target: string, purpose: OtpPurpose, code: string): Promise<boolean> {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.otpCodes)
    .where(and(eq(schema.otpCodes.target, target), eq(schema.otpCodes.purpose, purpose), isNull(schema.otpCodes.consumedAt), gt(schema.otpCodes.expiresAt, new Date())))
    .orderBy(desc(schema.otpCodes.createdAt))
    .limit(1);
  if (!row || row.attempts >= OTP_MAX_ATTEMPTS) return false;
  if (!safeEqual(row.codeHash, hmac(`${target}:${code.trim()}`))) {
    await db.update(schema.otpCodes).set({ attempts: row.attempts + 1 }).where(eq(schema.otpCodes.id, row.id));
    return false;
  }
  await db.update(schema.otpCodes).set({ consumedAt: new Date() }).where(eq(schema.otpCodes.id, row.id));
  return true;
}

/** Find or create the user for a verified phone/email and give them a role. */
export async function upsertVerifiedUser(target: string, role: Role, name?: string | null, grant = true) {
  const db = await getDb();
  const byEmail = target.includes("@");
  const col = byEmail ? schema.users.email : schema.users.phone;
  let [u] = await db.select().from(schema.users).where(eq(col, target));
  if (!u) {
    [u] = await db
      .insert(schema.users)
      .values(byEmail ? { email: target, name: name ?? null } : { phone: target, name: name ?? null })
      .returning();
    await audit({ id: u.id, roles: [role] }, "create", "user", u.id, { via: "otp" });
    if (byEmail && grant && !isStaffRole(role) && role !== "employee") {
      const w = welcomeEmail(role, name);
      await notify({ userId: u.id, to: target, channel: "email", template: "welcome", subject: w.subject, body: w.text, html: w.html });
    }
  } else if (name && !u.name) {
    await db.update(schema.users).set({ name }).where(eq(schema.users.id, u.id));
  }
  // Portal roles are self-service; staff roles are never granted here, and
  // neither is "employee" (only hiring grants it).
  if (grant && !isStaffRole(role) && role !== "employee") await grantRole(u.id, role);
  return u;
}
