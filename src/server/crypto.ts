import "server-only";
import { createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";

const DEV_SECRET = "auvira-dev-secret-not-for-production-use-0000000000";

export function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.APP_ENV === "production") throw new Error("AUTH_SECRET (≥32 chars) is required in production.");
  return DEV_SECRET;
}

export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
export const hmac = (v: string) => createHmac("sha256", secret()).update(v).digest("hex");
export const token = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const otpCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function hashPassword(pw: string): string {
  const salt = randomBytes(16).toString("hex");
  const key = scryptSync(pw, salt, 64).toString("hex");
  return `scrypt$${salt}$${key}`;
}

export function verifyPassword(pw: string, stored: string | null): boolean {
  if (!stored) return false;
  const [, salt, key] = stored.split("$");
  if (!salt || !key) return false;
  return safeEqual(scryptSync(pw, salt, 64).toString("hex"), key);
}

const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/** AUV-YYMMDD-XXXX (date in Africa/Nairobi). */
export function reference(prefix = "AUV"): string {
  const ymd = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" }).slice(2).replace(/-/g, "");
  let s = "";
  for (let i = 0; i < 4; i++) s += ALPHA[randomInt(0, ALPHA.length)];
  return `${prefix}-${ymd}-${s}`;
}
