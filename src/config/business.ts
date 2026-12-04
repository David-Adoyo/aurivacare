/**
 * Single source of truth for business facts (Masterplan §2).
 *
 * Every value is `null` until the business confirms it. Unset values render
 * as visible {{TOKEN}} pills in non-production builds (see <T />) and are
 * hidden or replaced by safe fallbacks where the masterplan says so.
 *
 * A production build (APP_ENV=production) fails if any REQUIRED token is unset.
 */

import { findService } from "./services";

export type TokenKey =
  | "LEGAL_ENTITY"
  | "KRA_PIN"
  | "DOMAIN"
  | "PHONE"
  | "WHATSAPP"
  | "SUPPORT_EMAIL"
  | "SUPPORT_HOURS"
  | "OFFICE_ADDRESS"
  | "SERVICE_AREAS"
  | "LAUNCH_SERVICES"
  | "RATE_CARD"
  | "RECLEAN_PROMISE"
  | "RECLEAN_PROMISE_SHORT"
  | "CANCELLATION_POLICY"
  | "DEPOSIT_POLICY"
  | "SUPPLIES_POLICY"
  | "INSURANCE_COVER"
  | "ROUTING_MODEL"
  | "COMMISSION_MODEL"
  | "PAYBILL_OR_TILL"
  | "CARD_PROVIDER"
  | "LEAD_TIME_DAYS"
  | "CONFIRM_SLA";

type TokenValue = string | number | string[] | null;

export const business: Record<TokenKey, TokenValue> = {
  LEGAL_ENTITY: null,
  KRA_PIN: null,
  DOMAIN: "auvira.co.ke", // assumed, unconfirmed (OPEN-QUESTIONS.md)
  PHONE: null, // +2547XXXXXXXX
  WHATSAPP: null, // +2547XXXXXXXX
  SUPPORT_EMAIL: null,
  SUPPORT_HOURS: null,
  OFFICE_ADDRESS: null, // hidden when empty
  SERVICE_AREAS: null, // e.g. ["Kilimani", "Westlands", ...]
  LAUNCH_SERVICES: ["regular-cleaning", "deep-cleaning", "move-out-cleaning", "sofa-carpet-cleaning", "airbnb-turnover"], // bookable instantly; others → quote
  RATE_CARD: null,
  RECLEAN_PROMISE: null, // hidden until set
  RECLEAN_PROMISE_SHORT: null,
  CANCELLATION_POLICY: null,
  DEPOSIT_POLICY: null,
  SUPPLIES_POLICY: null,
  INSURANCE_COVER: null, // hide insurance claims until set
  ROUTING_MODEL: "admin-mediated",
  COMMISSION_MODEL: null,
  PAYBILL_OR_TILL: null, // sandbox 174379 in development only, via env
  CARD_PROVIDER: null, // not enabled at launch
  LEAD_TIME_DAYS: null,
  CONFIRM_SLA: null,
};

/** Tokens a production build cannot ship without. */
export const REQUIRED_TOKENS: TokenKey[] = [
  "LEGAL_ENTITY",
  "KRA_PIN",
  "DOMAIN",
  "PHONE",
  "WHATSAPP",
  "SUPPORT_EMAIL",
  "SUPPORT_HOURS",
  "SERVICE_AREAS",
  "CANCELLATION_POLICY",
  "DEPOSIT_POLICY",
  "SUPPLIES_POLICY",
];

export const isProduction = process.env.APP_ENV === "production";

if (isProduction) {
  const missing = REQUIRED_TOKENS.filter((k) => isUnset(business[k]));
  if (missing.length) {
    throw new Error(
      `AUVIRA CARE production build blocked. Unresolved tokens: ${missing
        .map((k) => `{{${k}}}`)
        .join(", ")}. Set them in src/config/business.ts.`,
    );
  }
}

export function isUnset(v: TokenValue | undefined): boolean {
  return v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);
}

export function token(key: TokenKey): TokenValue {
  return business[key];
}

export function tokenString(key: TokenKey): string | null {
  const v = business[key];
  if (isUnset(v)) return null;
  return Array.isArray(v) ? v.join(", ") : String(v);
}

/** wa.me link if the WhatsApp number is set, otherwise the contact page. */
export function whatsappHref(text?: string): string {
  const n = tokenString("WHATSAPP");
  if (!n) return "/contact";
  const digits = n.replace(/\D/g, "");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function phoneHref(): string {
  const n = tokenString("PHONE");
  return n ? `tel:${n.replace(/\s/g, "")}` : "/contact";
}

export function serviceAreas(): string[] {
  const v = business.SERVICE_AREAS;
  return Array.isArray(v) ? v : [];
}

/**
 * Instant booking is allowed only for services in {{LAUNCH_SERVICES}}. In
 * previews (token unset, not production) every non-quote-only service is
 * bookable so the booking flow can be reviewed end to end.
 */
export function isBookable(serviceSlug: string): boolean {
  const v = business.LAUNCH_SERVICES;
  const svc = findService(serviceSlug)?.service;
  if (!svc || svc.quoteOnly || svc.regulated) return false;
  if (Array.isArray(v) && v.length) return v.includes(serviceSlug);
  return !isProduction;
}
