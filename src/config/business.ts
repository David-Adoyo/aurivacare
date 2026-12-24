/**
 * Business facts (Masterplan §2).
 *
 * The values below are the *defaults*. Staff edit the live values in
 * Admin → Settings → Business details; they are stored in the
 * `business_settings` table and read through `getBusiness()`
 * (src/server/business.ts). A value saved in Admin overrides the default here.
 *
 * Unset values render as visible {{TOKEN}} pills in non-production builds
 * (see <T />) and are hidden or replaced by safe fallbacks in production.
 */

import { families, findService, type ServiceFamily } from "./services";

export type TokenKey =
  | "LEGAL_ENTITY"
  | "KRA_PIN"
  | "DOMAIN"
  | "PHONE"
  | "WHATSAPP"
  | "SUPPORT_EMAIL"
  | "INFO_EMAIL"
  | "SUPPORT_HOURS"
  | "OFFICE_ADDRESS"
  | "SERVICE_AREAS"
  | "LAUNCH_SERVICES"
  | "SERVICES_OFF"
  | "RATE_CARD"
  | "RECLEAN_PROMISE"
  | "RECLEAN_PROMISE_SHORT"
  | "CANCELLATION_POLICY"
  | "DEPOSIT_POLICY"
  | "DEPOSIT_PERCENT"
  | "COMMISSION_PERCENT"
  | "SUPPLIES_POLICY"
  | "ROUTING_MODEL"
  | "COMMISSION_MODEL"
  | "PAYBILL_OR_TILL"
  | "CARD_PROVIDER"
  | "LEAD_TIME_DAYS"
  | "CONFIRM_SLA"
  | "SIGNATORY_NAME"
  | "SIGNATORY_TITLE"
  | "QUOTE_TERMS"
  | "QUOTE_VALID_DAYS"
  | "CONTRACT_TERMS"
  | "CONTRACT_NOTICE_DAYS"
  | "VAT_STATUS"
  | "ETIMS_ITEM_CLASS"
  | "ETIMS_BRANCH_ID";

export type TokenValue = string | number | string[] | null;
export type BusinessValues = Record<TokenKey, TokenValue>;

export const businessDefaults: BusinessValues = {
  LEGAL_ENTITY: null,
  KRA_PIN: null,
  DOMAIN: "auvira.co.ke",
  PHONE: "+254 786 111 185",
  WHATSAPP: "+254 786 111 185",
  SUPPORT_EMAIL: "support@auvira.co.ke",
  INFO_EMAIL: "info@auvira.co.ke",
  SUPPORT_HOURS: "Mon–Fri, 9am–5pm",
  OFFICE_ADDRESS: null, // hidden when empty
  SERVICE_AREAS: null, // e.g. ["Kilimani", "Westlands", ...]
  SERVICES_OFF: null, // service families switched off in Admin → Settings (hidden from the site)
  LAUNCH_SERVICES: ["regular-cleaning", "deep-cleaning", "move-out-cleaning", "sofa-carpet-cleaning", "airbnb-turnover"], // bookable instantly; others → quote
  RATE_CARD: null,
  RECLEAN_PROMISE: null, // hidden until set
  RECLEAN_PROMISE_SHORT: null,
  CANCELLATION_POLICY: "Cancel or reschedule free of charge up to 24 hours before your visit. Within 24 hours, 50% of the visit price is charged. If the team has set off, or cannot get in or start because no one is on site, the full price is charged.",
  DEPOSIT_POLICY: "Once you accept the agreed price, a 40% deposit by M-Pesa secures your date. For standard bookings the balance is paid before the visit; for projects and quotations it is due within 7 days of completion.",
  DEPOSIT_PERCENT: 40,
  SUPPLIES_POLICY: "Our teams bring professional cleaning products and standard equipment. Tell us if you would like us to use your own products, or if any surface needs special care.",
  ROUTING_MODEL: "admin-mediated",
  COMMISSION_MODEL: null,
  COMMISSION_PERCENT: null, // % kept from each partner job at sign-off
  PAYBILL_OR_TILL: null, // sandbox 174379 in development only, via env
  CARD_PROVIDER: null, // not enabled at launch
  LEAD_TIME_DAYS: null,
  CONFIRM_SLA: null,
  SIGNATORY_NAME: null, // who signs quotations and letters
  SIGNATORY_TITLE: null,
  QUOTE_VALID_DAYS: 30,
  QUOTE_TERMS: [
    "Prices are in Kenya Shillings and include labour, equipment and standard cleaning products unless stated otherwise.",
    "Work is scheduled once this quotation is accepted and any deposit shown is received.",
    "Additional work outside the scope above is quoted separately before it starts.",
    "The balance is due on completion, payable by M-Pesa against our invoice.",
  ].join("\n"),
  VAT_STATUS: "not_registered", // registered → 16% VAT (eTIMS band B); otherwise Non-VAT (band D)
  ETIMS_ITEM_CLASS: null, // KRA item classification code for cleaning services
  ETIMS_BRANCH_ID: "00", // KRA branch: 00 is the head office
  CONTRACT_NOTICE_DAYS: 30,
  CONTRACT_TERMS: [
    "Visits take place on the agreed days and time window. Public holidays move to the next working day unless agreed otherwise.",
    "Someone authorised must be at the property, or the agreed access arrangement must be in place, for every visit.",
    "Each month is invoiced in advance and is payable by M-Pesa within 7 days of the invoice.",
    "A visit missed because the team could not get in counts as completed; a visit we miss is moved or credited.",
    "Either side may end the contract early with written notice; the notice period is shown on this contract.",
    "The agreed price is fixed for the term. Changes to scope or frequency are agreed in writing first.",
  ].join("\n"),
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

/** Show unset settings as {{TOKEN}} pills: only on preview and local builds, never on the live site. */
export const showTokenGaps = !isProduction && process.env.VERCEL_ENV !== "production";

/**
 * Whether search engines may index the site. On in full production, or when
 * SEARCH_INDEXING=on is set, which allows indexing before payments and SMS go live.
 * Preview and local deployments are never indexed either way.
 */
export const searchIndexing = () =>
  process.env.VERCEL_ENV !== "preview" && (process.env.APP_ENV === "production" || process.env.SEARCH_INDEXING === "on");

export function isUnset(v: TokenValue | undefined): boolean {
  return v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);
}

export function missingRequired(v: BusinessValues): TokenKey[] {
  return REQUIRED_TOKENS.filter((k) => isUnset(v[k]));
}

type FieldKind = "text" | "textarea" | "number" | "services" | "families" | "select";
export type BusinessField = { key: TokenKey; label: string; kind: FieldKind; hint?: string; placeholder?: string; options?: { value: string; label: string }[] };

/** What staff can edit in Admin → Settings, grouped as shown there. */
export const BUSINESS_FIELDS: { group: string; fields: BusinessField[] }[] = [
  {
    group: "Company",
    fields: [
      { key: "LEGAL_ENTITY", label: "Registered company name", kind: "text", hint: "Shown on invoices and job adverts." },
      { key: "KRA_PIN", label: "KRA PIN", kind: "text", placeholder: "P0XXXXXXXXX" },
      { key: "OFFICE_ADDRESS", label: "Office address", kind: "text", hint: "Optional. Hidden from the site when empty." },
    ],
  },
  {
    group: "Contact",
    fields: [
      { key: "PHONE", label: "Phone", kind: "text", placeholder: "+254 7XX XXX XXX" },
      { key: "WHATSAPP", label: "WhatsApp number", kind: "text", placeholder: "+254 7XX XXX XXX", hint: "Every WhatsApp button on the site opens a chat with this number." },
      { key: "SUPPORT_EMAIL", label: "Support email", kind: "text", placeholder: "support@auvira.co.ke", hint: "For customers with bookings, invoices and account questions. Printed on documents." },
      { key: "INFO_EMAIL", label: "General enquiries email", kind: "text", placeholder: "info@auvira.co.ke", hint: "For general, business and partnership enquiries." },
      { key: "SUPPORT_HOURS", label: "Support hours", kind: "text", placeholder: "Mon–Sat, 7am–7pm" },
    ],
  },
  {
    group: "Booking",
    fields: [
      { key: "SERVICES_OFF", label: "Services on the website", kind: "families", hint: "Switch off a whole family, or single services within it, to take them off the website: menus, service pages, pricing, location pages and the booking and quote forms. Switch them on again to bring them back. Existing bookings are not affected." },
      { key: "LAUNCH_SERVICES", label: "Instant booking", kind: "services", hint: "Ticked services can be booked and paid online. Everything else goes to the quote form." },
      { key: "LEAD_TIME_DAYS", label: "Minimum notice (days)", kind: "number", hint: "How many days ahead the earliest booking date is." },
      { key: "CONFIRM_SLA", label: "Confirmation promise", kind: "text", placeholder: "We confirm within 2 working hours" },
      { key: "DEPOSIT_PERCENT", label: "Standard deposit (%)", kind: "number", hint: "Applied automatically to every agreed price: instant bookings, staff-priced bookings and quotations. Staff can override it on one job. 0 = no deposit. Update the deposit policy text below to match." },
      { key: "PAYBILL_OR_TILL", label: "M-Pesa till or paybill", kind: "text", hint: "Shown to customers. Live payments also need the Daraja keys on Vercel." },
    ],
  },
  {
    group: "Tax and KRA eTIMS",
    fields: [
      {
        key: "VAT_STATUS",
        label: "VAT status",
        kind: "select",
        options: [
          { value: "not_registered", label: "Not VAT-registered (Non-VAT invoices, band D)" },
          { value: "registered", label: "VAT-registered (16% VAT, band B)" },
        ],
        hint: "Applies to invoices issued from now on. Booking prices include VAT; quotations add VAT on top. Check with your accountant before changing it.",
      },
      { key: "ETIMS_ITEM_CLASS", label: "KRA item classification code", kind: "text", placeholder: "From KRA's item classification list", hint: "The code KRA uses for cleaning services. Your accountant or the eTIMS portal (Item classification) gives it. Needed before invoices can be sent to KRA." },
      { key: "ETIMS_BRANCH_ID", label: "KRA branch ID", kind: "text", placeholder: "00", hint: "00 is the head office. Only change it if KRA registered you with another branch." },
    ],
  },
  {
    group: "Quotations and letters",
    fields: [
      { key: "SIGNATORY_NAME", label: "Signed by (name)", kind: "text", hint: "Printed under the signature line on quotations and letters." },
      { key: "SIGNATORY_TITLE", label: "Signatory job title", kind: "text", placeholder: "Operations Manager" },
      { key: "QUOTE_VALID_DAYS", label: "Quotations valid for (days)", kind: "number", hint: "Sets the default expiry date on new quotations." },
      { key: "QUOTE_TERMS", label: "Quotation terms", kind: "textarea", hint: "One term per line. Printed on every quotation." },
      { key: "CONTRACT_TERMS", label: "Cleaning contract terms", kind: "textarea", hint: "One term per line. Printed on every regular cleaning contract." },
      { key: "CONTRACT_NOTICE_DAYS", label: "Contract notice period (days)", kind: "number", hint: "Notice either side gives to end a contract early." },
    ],
  },
  {
    group: "Policies and promises",
    fields: [
      { key: "CANCELLATION_POLICY", label: "Cancellation policy", kind: "textarea" },
      { key: "DEPOSIT_POLICY", label: "Deposit policy", kind: "textarea" },
      { key: "SUPPLIES_POLICY", label: "Supplies policy", kind: "textarea", hint: "Who brings the cleaning products and equipment." },
      { key: "RECLEAN_PROMISE", label: "Re-clean promise", kind: "textarea", hint: "Optional. The /our-promise page and its links stay hidden until this is set." },
      { key: "RECLEAN_PROMISE_SHORT", label: "Re-clean promise (short)", kind: "text", hint: "One line for the homepage trust strip." },
      { key: "RATE_CARD", label: "Pricing note", kind: "textarea", hint: "Optional text for the pricing page. Per-service prices are set in the rate card below." },
      { key: "COMMISSION_PERCENT", label: "Partner commission (%)", kind: "number", hint: "Kept from each partner job's agreed price when operations signs it off; the rest is the partner's payout. 0 = no commission. Applies to jobs signed off from now on." },
      { key: "COMMISSION_MODEL", label: "Partner commission terms", kind: "text", hint: "Internal. The commission terms in words, shown on Partner payouts." },
    ],
  },
];
export const EDITABLE_KEYS = new Set<TokenKey>(BUSINESS_FIELDS.flatMap((g) => g.fields.map((f) => f.key)));

/** Helpers over one snapshot of the business values. */
export function makeBusiness(v: BusinessValues) {
  const str = (key: TokenKey): string | null => {
    const x = v[key];
    if (isUnset(x)) return null;
    return Array.isArray(x) ? x.join(", ") : String(x);
  };
  const off = new Set(Array.isArray(v.SERVICES_OFF) ? v.SERVICES_OFF : []);
  /** A service family is on unless staff switched it off. */
  const familyOn = (familySlug: string): boolean => !off.has(familySlug);
  /** A service is on when it and its family are both on. Unknown slugs are off. */
  const serviceOn = (serviceSlug: string): boolean => {
    const found = findService(serviceSlug);
    return !!found && familyOn(found.family.slug) && !off.has(serviceSlug);
  };
  const isBookable = (serviceSlug: string): boolean => {
    const launch = v.LAUNCH_SERVICES;
    const svc = findService(serviceSlug)?.service;
    if (!svc || svc.quoteOnly || svc.regulated || !serviceOn(serviceSlug)) return false;
    if (Array.isArray(launch) && launch.length) return launch.includes(serviceSlug);
    // Preview only: with no launch list, every bookable service is open for testing.
    return !isProduction;
  };
  return {
    values: v,
    str,
    /** wa.me link if the WhatsApp number is set, otherwise the contact page. */
    whatsappHref(text?: string): string {
      const n = str("WHATSAPP");
      if (!n) return "/contact";
      return `https://wa.me/${n.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
    },
    phoneHref(): string {
      const n = str("PHONE");
      return n ? `tel:${n.replace(/\s/g, "")}` : "/contact";
    },
    areas(): string[] {
      return Array.isArray(v.SERVICE_AREAS) ? v.SERVICE_AREAS : [];
    },
    /** Standard deposit percentage (0–100). */
    depositPercent(): number {
      const n = Number(v.DEPOSIT_PERCENT);
      return Number.isFinite(n) && n >= 0 ? Math.min(Math.floor(n), 100) : 0;
    },
    /** VAT-registered sellers charge 16% VAT; the env switch is kept for older setups. */
    vatRegistered(): boolean {
      return v.VAT_STATUS === "registered" || process.env.VAT_REGISTERED === "true";
    },
    /** Commission kept from partner jobs (0–50%). */
    commissionPercent(): number {
      const n = Number(v.COMMISSION_PERCENT);
      return Number.isFinite(n) && n >= 0 ? Math.min(n, 50) : 0;
    },
    leadDays(): number {
      const n = Number(v.LEAD_TIME_DAYS);
      return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    },
    familyOn,
    serviceOn,
    /** Families shown on the site, each with only its switched-on services. A family with none on is hidden. */
    liveFamilies(): ServiceFamily[] {
      return families
        .filter((f) => familyOn(f.slug))
        .map((f) => ({ ...f, services: f.services.filter((s) => !off.has(s.slug)) }))
        .filter((f) => f.services.length > 0);
    },
    /** The live family with this slug (switched-on services only), or null if it is hidden. */
    liveFamily(slug: string): ServiceFamily | null {
      const f = families.find((x) => x.slug === slug);
      if (!f || !familyOn(f.slug)) return null;
      const services = f.services.filter((s) => !off.has(s.slug));
      return services.length ? { ...f, services } : null;
    },
    isBookable,
    bookableSlugs(): string[] {
      return families.flatMap((f) => f.services.filter((s) => isBookable(s.slug)).map((s) => s.slug));
    },
    launchListSet(): boolean {
      return Array.isArray(v.LAUNCH_SERVICES) && v.LAUNCH_SERVICES.length > 0;
    },
  };
}
export type Business = ReturnType<typeof makeBusiness>;
