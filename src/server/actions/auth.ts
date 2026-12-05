"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { audit } from "../audit";
import { verifyPassword } from "../crypto";
import { rateLimit } from "../ratelimit";
import { createSession, destroySession, issueOtp, upsertVerifiedUser, verifyOtp } from "../auth/session";
import { isStaffRole, type Role } from "../auth/permissions";
import { normalisePhone } from "@/lib/format";
import type { ActionState } from "@/lib/action";
import { str } from "./util";

const PORTAL: Record<string, { role: Role; home: string; grant?: false }> = {
  customer: { role: "customer", home: "/account" },
  partner: { role: "partner", home: "/partners/app" },
  applicant: { role: "applicant", home: "/careers/app" },
  // Signing in never makes anyone an employee: the role comes from being hired.
  employee: { role: "employee", home: "/careers/app/shifts", grant: false },
};

/** Only same-site relative paths are allowed after login (no open redirects). */
function safeNext(n: string, fallback: string) {
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : fallback;
}

function parseTarget(raw: string): string | null {
  if (raw.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? raw.toLowerCase() : null;
  return normalisePhone(raw);
}

export async function requestCode(_: ActionState, fd: FormData): Promise<ActionState> {
  const target = parseTarget(str(fd, "target"));
  if (!target) return { ok: false, errors: { target: "Enter a Kenyan mobile number (e.g. 0712 345 678) or an email address." } };
  const r = await issueOtp(target, "login");
  if (!r.ok) return { ok: false, message: r.error };
  return { ok: true, data: { step: "verify", target, sandboxCode: r.sandboxCode } };
}

export async function verifyCode(_: ActionState, fd: FormData): Promise<ActionState> {
  const target = str(fd, "target");
  const as = PORTAL[str(fd, "as")] ?? PORTAL.customer;
  const code = str(fd, "code");
  const keep = { step: "verify", target };
  if (!/^\d{6}$/.test(code)) return { ok: false, errors: { code: "Enter the 6-digit code." }, data: keep };
  if (!(await verifyOtp(target, "login", code))) return { ok: false, errors: { code: "That code is wrong or has expired. Request a new one." }, data: keep };
  const name = str(fd, "name") || null;
  const u = await upsertVerifiedUser(target, as.role, name, as.grant !== false);
  await createSession(u.id);
  await audit({ id: u.id, roles: [as.role] }, "login", "user", u.id, { via: "otp" });
  redirect(safeNext(str(fd, "next"), as.home));
}

export async function staffPassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd, "email").toLowerCase();
  const rl = await rateLimit(`staff-login:${email}`, 8, 15 * 60);
  if (!rl.ok) return { ok: false, message: "Too many attempts. Try again in 15 minutes." };
  const db = await getDb();
  const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  const roles = u ? await db.select().from(schema.userRoles).where(eq(schema.userRoles.userId, u.id)) : [];
  // Same message whether the email exists or not (no account enumeration).
  if (!u || !verifyPassword(str(fd, "password"), u.passwordHash) || !roles.some((r) => isStaffRole(r.role))) {
    await audit(u ? { id: u.id, roles: roles.map((r) => r.role) } : null, "login_failed", "user", u?.id ?? null, { email: email.replace(/^(.).*@/, "$1***@") });
    return { ok: false, message: "Email or password is incorrect." };
  }
  const r = await issueOtp(email, "staff_mfa");
  if (!r.ok) return { ok: false, message: r.error };
  return { ok: true, data: { step: "mfa", target: email, sandboxCode: r.sandboxCode } };
}

export async function staffMfa(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd, "target");
  const code = str(fd, "code");
  const keep = { step: "mfa", target: email };
  if (!(await verifyOtp(email, "staff_mfa", code))) return { ok: false, errors: { code: "That code is wrong or has expired." }, data: keep };
  const db = await getDb();
  const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (!u) return { ok: false, message: "Account not found." };
  await createSession(u.id, { mfa: true, staff: true });
  await audit({ id: u.id, roles: ["staff"] }, "login", "user", u.id, { via: "password+otp" });
  redirect(safeNext(str(fd, "next"), "/admin"));
}

export async function logout() {
  await destroySession();
  redirect("/");
}
