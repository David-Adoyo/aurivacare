/**
 * AUVIRA database schema (PostgreSQL). Runs on Supabase Postgres in
 * production (DATABASE_URL) and on embedded PGlite for local/preview.
 *
 * Money: integer minor units (cents) + currency code. Time: timestamptz (UTC).
 * Every table with demo seed rows has `is_demo` so production can exclude them.
 */
import type { PriceResult } from "@/lib/pricing";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
const ts = (name: string) => timestamp(name, { withTimezone: true });
const demo = () => boolean("is_demo").notNull().default(false);

/* ───────────────────────── Identity & access ───────────────────────── */

export const users = pgTable(
  "users",
  {
    id: id(),
    name: text("name"),
    email: text("email"),
    phone: text("phone"), // E.164
    passwordHash: text("password_hash"), // staff only
    lockedUntil: ts("locked_until"),
    failedLogins: integer("failed_logins").notNull().default(0),
    notifyEmail: boolean("notify_email").notNull().default(true),
    notifySms: boolean("notify_sms").notNull().default(true),
    deletionRequestedAt: ts("deletion_requested_at"),
    isDemo: demo(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email), uniqueIndex("users_phone_uq").on(t.phone)],
);

export const userRoles = pgTable(
  "user_roles",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    grantedBy: text("granted_by"),
    grantedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.role] })],
);

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 of the cookie token
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  mfa: boolean("mfa").notNull().default(false),
  createdAt: createdAt(),
  expiresAt: ts("expires_at").notNull(),
});

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: id(),
    target: text("target").notNull(), // phone (E.164) or email
    purpose: text("purpose").notNull(), // login | staff_mfa | staff_reset
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: ts("expires_at").notNull(),
    consumedAt: ts("consumed_at"),
    createdAt: createdAt(),
  },
  (t) => [index("otp_target_idx").on(t.target)],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: ts("window_start").notNull(),
  count: integer("count").notNull().default(0),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    actorUserId: text("actor_user_id"),
    actorRoles: text("actor_roles"),
    action: text("action").notNull(), // view_sensitive | status_change | permission_change | create | update | ...
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id"),
    meta: jsonb("meta"),
    ip: text("ip"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_resource_idx").on(t.resourceType, t.resourceId)],
);

export const notifications = pgTable("notifications", {
  id: id(),
  userId: text("user_id"),
  channel: text("channel").notNull(), // sms | email | whatsapp | in_app
  to: text("to"),
  template: text("template").notNull(),
  subject: text("subject"),
  body: text("body").notNull(),
  status: text("status").notNull().default("queued"), // queued | sent | failed | simulated
  providerRef: text("provider_ref"),
  readAt: ts("read_at"),
  createdAt: createdAt(),
});

/** Official emails staff send from company addresses (Admin → Send email). */
export const staffEmails = pgTable("staff_emails", {
  id: id(),
  senderUserId: text("sender_user_id").notNull(),
  senderName: text("sender_name").notNull(),
  fromAddress: text("from_address").notNull(),
  toAddresses: text("to_addresses").notNull(),
  ccAddresses: text("cc_addresses"),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  attachmentNames: text("attachment_names"),
  status: text("status").notNull(), // sent | failed | simulated
  providerRef: text("provider_ref"),
  createdAt: createdAt(),
});

/* ───────────────────────── Settings, CMS, SEO ───────────────────────── */

export const serviceSettings = pgTable("service_settings", {
  slug: text("slug").primaryKey(),
  bookable: boolean("bookable").notNull().default(false),
  // indicative rate card (null = price on quote)
  baseCents: integer("base_cents"),
  perBedroomCents: integer("per_bedroom_cents"),
  perBathroomCents: integer("per_bathroom_cents"),
  perSqmCents: integer("per_sqm_cents"),
  updatedAt: updatedAt(),
});

/** Pricing rules edited in Admin → Pricing; one row ("current") overriding the starter numbers in src/lib/pricing.ts. */
export const pricingConfig = pgTable("pricing_config", {
  id: text("id").primaryKey(),
  config: jsonb("config").$type<Record<string, unknown>>().notNull(),
  updatedBy: text("updated_by"),
  updatedAt: updatedAt(),
});

/** Business details edited in Admin → Settings (key = TokenKey). */
export const businessSettings = pgTable("business_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value"),
  updatedBy: text("updated_by"),
  updatedAt: updatedAt(),
});

export const serviceAreas = pgTable("service_areas", {
  id: id(),
  name: text("name").notNull().unique(),
  county: text("county").notNull().default("Nairobi"),
  active: boolean("active").notNull().default(true),
  isDemo: demo(),
  createdAt: createdAt(),
});

export const featureFlags = pgTable("feature_flags", {
  key: text("key").primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  description: text("description"),
});

export const seoMetadata = pgTable("seo_metadata", {
  path: text("path").primaryKey(),
  title: text("title"),
  description: text("description"),
  noindex: boolean("noindex").notNull().default(false),
  updatedAt: updatedAt(),
});

export const redirects = pgTable("redirects", {
  from: text("from_path").primaryKey(),
  to: text("to_path").notNull(),
  code: integer("code").notNull().default(301),
  createdAt: createdAt(),
});

export const counters = pgTable("counters", {
  key: text("key").primaryKey(),
  value: integer("value").notNull().default(0),
});

export const contactMessages = pgTable("contact_messages", {
  id: id(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  topic: text("topic").notNull(),
  body: text("body").notNull(),
  status: text("status").notNull().default("new"), // new | open | closed
  assignedTo: text("assigned_to"),
  createdAt: createdAt(),
});

export const leads = pgTable("leads", {
  id: id(),
  kind: text("kind").notNull(), // out_of_area
  area: text("area"),
  phone: text("phone").notNull(),
  createdAt: createdAt(),
});

/* ───────────────────────── Files ───────────────────────── */

export const attachments = pgTable("attachments", {
  id: id(),
  ownerType: text("owner_type").notNull(), // booking | quote_request | partner_document | evidence | application
  ownerId: text("owner_id").notNull(),
  filename: text("filename").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  storageKey: text("storage_key").notNull(),
  uploadedBy: text("uploaded_by"),
  createdAt: createdAt(),
});

/* ───────────────────────── Customers ───────────────────────── */

export const customerProperties = pgTable("customer_properties", {
  id: id(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  area: text("area").notNull(),
  address: text("address").notNull(),
  propertyType: text("property_type"),
  createdAt: createdAt(),
});

export const bookings = pgTable(
  "bookings",
  {
    id: id(),
    ref: text("ref").notNull().unique(),
    customerId: text("customer_id").notNull().references(() => users.id),
    serviceSlug: text("service_slug").notNull(),
    status: text("status").notNull().default("submitted"),
    area: text("area").notNull(),
    address: text("address").notNull(),
    propertyType: text("property_type").notNull(),
    bedrooms: integer("bedrooms"),
    bathrooms: integer("bathrooms"),
    sizeSqm: integer("size_sqm"),
    seats: integer("seats"),
    condition: text("condition"), // light | normal | heavy
    emptyProperty: boolean("empty_property").notNull().default(false),
    frequency: text("frequency").notNull().default("one_time"),
    date: text("date"), // YYYY-MM-DD (Africa/Nairobi)
    timeWindow: text("time_window"),
    flexible: boolean("flexible").notNull().default(false),
    addons: jsonb("addons").$type<string[]>().notNull().default([]),
    instructions: text("instructions"),
    contactName: text("contact_name").notNull(),
    contactPhone: text("contact_phone").notNull(),
    contactEmail: text("contact_email"),
    priceCents: integer("price_cents"),
    depositCents: integer("deposit_cents"),
    /** Engine output at booking time: lines, hours, team, review reasons. */
    priceBreakdown: jsonb("price_breakdown").$type<PriceResult>(),
    priceSource: text("price_source"), // instant | estimate | staff
    currency: text("currency").notNull().default("KES"),
    assignedEmployeeId: text("assigned_employee_id"),
    workOrderId: text("work_order_id"),
    recurringPlanId: text("recurring_plan_id"),
    contractId: text("contract_id"),
    onsiteConfirmed: boolean("onsite_confirmed").notNull().default(false),
    onsiteName: text("onsite_name"),
    onsitePhone: text("onsite_phone"),
    quoteRequestId: text("quote_request_id"),
    isDemo: demo(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("bookings_customer_idx").on(t.customerId), index("bookings_status_idx").on(t.status)],
);

export const recurringPlans = pgTable("recurring_plans", {
  id: id(),
  customerId: text("customer_id").notNull().references(() => users.id),
  serviceSlug: text("service_slug").notNull(),
  frequency: text("frequency").notNull(),
  status: text("status").notNull().default("active"), // active | paused | cancelled
  nextDate: text("next_date"),
  createdAt: createdAt(),
});

export const statusHistory = pgTable(
  "status_history",
  {
    id: id(),
    entity: text("entity").notNull(), // booking | quote_request | opportunity | application | payment | work_order | partner
    entityId: text("entity_id").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),
    byUserId: text("by_user_id"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("status_history_entity_idx").on(t.entity, t.entityId)],
);

/** Regular cleaning on a contract: requested by a customer, offered by staff, accepted online. */
export const cleaningContracts = pgTable("cleaning_contracts", {
  id: id(),
  ref: text("ref").notNull().unique(),
  number: text("number").unique(), // AUV-CON-YYYY-00001, set when offered
  customerId: text("customer_id").notNull().references(() => users.id),
  status: text("status").notNull().default("requested"), // requested | offered | active | paused | declined | cancelled | ended
  serviceSlug: text("service_slug").notNull(),
  organisation: text("organisation"),
  propertyType: text("property_type").notNull(),
  bedrooms: integer("bedrooms"),
  bathrooms: integer("bathrooms"),
  sizeSqm: integer("size_sqm"),
  area: text("area").notNull(),
  address: text("address").notNull(),
  frequency: text("frequency").notNull(),
  visitDays: jsonb("visit_days").$type<string[]>().notNull().default([]),
  timeWindow: text("time_window"),
  termMonths: integer("term_months").notNull(),
  startDate: text("start_date"),
  endDate: text("end_date"),
  access: text("access").notNull(),
  onsiteName: text("onsite_name"),
  onsitePhone: text("onsite_phone"),
  contactName: text("contact_name").notNull(),
  contactPhone: text("contact_phone").notNull(),
  contactEmail: text("contact_email"),
  customerNotes: text("customer_notes"),
  scope: text("scope"),
  visitCents: integer("visit_cents"),
  monthlyCents: integer("monthly_cents"),
  extraTerms: text("extra_terms"),
  offeredAt: ts("offered_at"),
  acceptedAt: ts("accepted_at"),
  acceptedName: text("accepted_name"),
  endedReason: text("ended_reason"),
  isDemo: demo(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const quoteRequests = pgTable("quote_requests", {
  id: id(),
  ref: text("ref").notNull().unique(),
  customerId: text("customer_id").notNull().references(() => users.id),
  organisation: text("organisation"),
  contactName: text("contact_name").notNull(),
  contactPhone: text("contact_phone").notNull(),
  contactEmail: text("contact_email"),
  serviceSlug: text("service_slug"),
  projectType: text("project_type").notNull(),
  area: text("area").notNull(),
  siteAddress: text("site_address").notNull(),
  scope: text("scope").notNull(),
  siteSize: text("site_size"),
  startDate: text("start_date"),
  deadline: text("deadline"),
  accessHours: text("access_hours"),
  budgetCents: integer("budget_cents"),
  requirements: jsonb("requirements").$type<string[]>().notNull().default([]),
  buyerKraPin: text("buyer_kra_pin"),
  status: text("status").notNull().default("submitted"), // submitted | under_review | quoted | accepted | declined | published | cancelled
  isDemo: demo(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const quotes = pgTable("quotes", {
  id: id(),
  quoteRequestId: text("quote_request_id").notNull().references(() => quoteRequests.id),
  amountCents: integer("amount_cents").notNull(),
  depositCents: integer("deposit_cents"),
  currency: text("currency").notNull().default("KES"),
  scope: text("scope").notNull(),
  exclusions: text("exclusions"),
  validUntil: text("valid_until").notNull(),
  number: text("number").unique(), // AUV-QUO-YYYY-NNNNN (null on quotes made before numbering)
  subtotalCents: integer("subtotal_cents"),
  vatCents: integer("vat_cents").notNull().default(0),
  paymentTerms: text("payment_terms"),
  notes: text("notes"),
  status: text("status").notNull().default("sent"), // sent | accepted | declined | expired
  createdBy: text("created_by"),
  createdAt: createdAt(),
});

export const reviews = pgTable("reviews", {
  id: id(),
  bookingId: text("booking_id").notNull().unique().references(() => bookings.id),
  customerId: text("customer_id").notNull(),
  serviceSlug: text("service_slug").notNull(),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  status: text("status").notNull().default("pending"), // pending | published | hidden
  isDemo: demo(),
  createdAt: createdAt(),
});

export const complaints = pgTable("complaints", {
  id: id(),
  bookingId: text("booking_id"),
  customerId: text("customer_id").notNull(),
  kind: text("kind").notNull().default("complaint"), // complaint | incident | damage | reclean
  body: text("body").notNull(),
  status: text("status").notNull().default("open"), // open | investigating | resolved
  resolution: text("resolution"),
  createdAt: createdAt(),
});

/* ───────────────────────── Payments & invoices ───────────────────────── */

export const invoices = pgTable("invoices", {
  id: id(),
  number: text("number").notNull().unique(),
  bookingId: text("booking_id"),
  quoteRequestId: text("quote_request_id"),
  customerId: text("customer_id").notNull(),
  buyerName: text("buyer_name").notNull(),
  buyerKraPin: text("buyer_kra_pin"),
  subtotalCents: integer("subtotal_cents").notNull(),
  vatCents: integer("vat_cents").notNull().default(0),
  totalCents: integer("total_cents").notNull(),
  paidCents: integer("paid_cents").notNull().default(0),
  currency: text("currency").notNull().default("KES"),
  status: text("status").notNull().default("issued"), // issued | part_paid | paid | void
  etimsStatus: text("etims_status").notNull().default("pending"), // pending | exported | submitted | failed
  etimsRef: text("etims_ref"),
  contractId: text("contract_id"),
  billingMonth: text("billing_month"), // YYYY-MM, for contract invoices
  emailedAt: ts("emailed_at"), // last time the invoice was emailed to the customer
  emailedTo: text("emailed_to"),
  issuedAt: createdAt(),
  kind: text("kind").notNull().default("invoice"), // invoice | credit_note
  originalInvoiceId: text("original_invoice_id"), // credit notes: the invoice reversed
  creditReason: text("credit_reason"), // eTIMS refund reason code
  taxInclusive: boolean("tax_inclusive").notNull().default(false), // line prices already include VAT
  vatRegistered: boolean("vat_registered").notNull().default(false), // seller's VAT status when issued
  // KRA eTIMS: the control unit's answer, printed on the invoice.
  etimsInvoiceNo: integer("etims_invoice_no").unique(), // our sequential eTIMS invoice number
  etimsRcptNo: integer("etims_rcpt_no"), // CU invoice number
  etimsTotalRcptNo: integer("etims_total_rcpt_no"),
  etimsInternalData: text("etims_internal_data"),
  etimsSignature: text("etims_signature"),
  etimsSdcId: text("etims_sdc_id"), // CU serial number
  etimsMrcNo: text("etims_mrc_no"),
  etimsSignedAt: ts("etims_signed_at"),
  etimsSource: text("etims_source"), // oscu | manual
  etimsError: text("etims_error"),
  etimsAttempts: integer("etims_attempts").notNull().default(0),
  etimsLastAttemptAt: ts("etims_last_attempt_at"),
});

export const quoteLines = pgTable("quote_lines", {
  id: id(),
  quoteId: text("quote_id").notNull().references(() => quotes.id, { onDelete: "cascade" }),
  position: integer("position").notNull().default(0),
  description: text("description").notNull(),
  quantity: real("quantity").notNull().default(1),
  unit: text("unit"), // e.g. visit, m², hour
  unitCents: integer("unit_cents").notNull(),
});

/** Admin-edited wording for letter templates (defaults in src/content/letters.ts). */
export const letterTemplates = pgTable("letter_templates", {
  key: text("key").primaryKey(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  updatedBy: text("updated_by"),
  updatedAt: updatedAt(),
});

export const invoiceLines = pgTable("invoice_lines", {
  id: id(),
  invoiceId: text("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  quantity: integer("quantity").notNull().default(1),
  unitCents: integer("unit_cents").notNull(),
  vatRate: real("vat_rate").notNull().default(0),
  taxType: text("tax_type").notNull().default("D"), // KRA eTIMS band A–E
  itemCode: text("item_code"),
  grossUnitCents: integer("gross_unit_cents"), // unit price including tax
  grossCents: integer("gross_cents"), // line total including tax
  taxCents: integer("tax_cents").notNull().default(0),
});

/** Services registered with KRA eTIMS (one item code per service). */
export const etimsItems = pgTable("etims_items", {
  key: text("key").primaryKey(), // service slug, or "general"
  itemCode: text("item_code").notNull().unique(),
  itemClassCode: text("item_class_code").notNull(),
  taxType: text("tax_type").notNull(),
  name: text("name").notNull(),
  registeredAt: ts("registered_at"),
  createdAt: createdAt(),
});

/** The OSCU device KRA issued to this business (server-side only). */
export const etimsDevice = pgTable("etims_device", {
  id: text("id").primaryKey(), // env:tin:branch
  env: text("env").notNull(),
  tin: text("tin").notNull(),
  branchId: text("branch_id").notNull(),
  deviceSerial: text("device_serial").notNull(),
  sdcId: text("sdc_id"),
  mrcNo: text("mrc_no"),
  cmcKey: text("cmc_key"),
  initializedAt: timestamp("initialized_at", { withTimezone: true }).notNull().defaultNow(),
});

export const payments = pgTable(
  "payments",
  {
    id: id(),
    invoiceId: text("invoice_id").notNull().references(() => invoices.id),
    customerId: text("customer_id").notNull(),
    provider: text("provider").notNull(), // mpesa_daraja | mpesa_simulator | card
    purpose: text("purpose").notNull(), // full | deposit | balance | milestone
    amountCents: integer("amount_cents").notNull(),
    currency: text("currency").notNull().default("KES"),
    phone: text("phone"),
    status: text("status").notNull().default("pending"), // pending | paid | failed | cancelled | refunded
    checkoutRequestId: text("checkout_request_id").unique(),
    merchantRequestId: text("merchant_request_id"),
    receipt: text("receipt"), // M-Pesa confirmation code
    receiptNumber: text("receipt_number"), // unique index in 0007; our receipt number, AUV-RCT-YYYY-NNNNN
    receiptEmailedAt: ts("receipt_emailed_at"),
    failureReason: text("failure_reason"),
    createdAt: createdAt(),
    confirmedAt: ts("confirmed_at"),
  },
  (t) => [index("payments_invoice_idx").on(t.invoiceId)],
);

export const paymentEvents = pgTable("payment_events", {
  id: id(),
  provider: text("provider").notNull(),
  checkoutRequestId: text("checkout_request_id"),
  kind: text("kind").notNull(), // callback | status_query
  raw: jsonb("raw").notNull(),
  outcome: text("outcome").notNull(), // applied | duplicate | unmatched | rejected
  createdAt: createdAt(),
});

export const refunds = pgTable("refunds", {
  id: id(),
  paymentId: text("payment_id").notNull().references(() => payments.id),
  amountCents: integer("amount_cents").notNull(),
  reason: text("reason").notNull(),
  status: text("status").notNull().default("requested"), // requested | processed
  byUserId: text("by_user_id").notNull(),
  createdAt: createdAt(),
});

/* ───────────────────────── Partners ───────────────────────── */

export const partnerCompanies = pgTable("partner_companies", {
  id: id(),
  ownerUserId: text("owner_user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  registrationNo: text("registration_no"),
  kraPin: text("kra_pin"),
  etimsCapable: boolean("etims_capable").notNull().default(false),
  contactName: text("contact_name"),
  contactPhone: text("contact_phone"),
  contactEmail: text("contact_email"),
  officeArea: text("office_area"),
  families: jsonb("families").$type<string[]>().notNull().default([]),
  areas: jsonb("areas").$type<string[]>().notNull().default([]),
  staffCapacity: integer("staff_capacity"),
  equipment: text("equipment"),
  references: text("references_text"),
  payoutRef: text("payout_ref"), // token from payout provider, never raw details
  status: text("status").notNull().default("draft"), // draft | submitted | under_review | verified | rejected | suspended
  termsAcceptedAt: ts("terms_accepted_at"),
  isDemo: demo(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const partnerDocuments = pgTable("partner_documents", {
  id: id(),
  partnerId: text("partner_id").notNull().references(() => partnerCompanies.id, { onDelete: "cascade" }),
  docType: text("doc_type").notNull(),
  attachmentId: text("attachment_id"),
  expiresAt: text("expires_at"), // YYYY-MM-DD
  status: text("status").notNull().default("pending"), // pending | approved | rejected | more_info
  note: text("note"),
  reviewerId: text("reviewer_id"),
  reviewedAt: ts("reviewed_at"),
  createdAt: createdAt(),
});

export const partnerBadges = pgTable("partner_badges", {
  id: id(),
  partnerId: text("partner_id").notNull().references(() => partnerCompanies.id, { onDelete: "cascade" }),
  badge: text("badge").notNull(), // verified_business | insured | waste_licence | pest_control | work_at_height
  sourceDocumentId: text("source_document_id"),
  grantedAt: createdAt(),
  expiresAt: text("expires_at"),
  revokedAt: ts("revoked_at"),
});

export const opportunities = pgTable("opportunities", {
  id: id(),
  ref: text("ref").notNull().unique(),
  bookingId: text("booking_id"),
  quoteRequestId: text("quote_request_id"),
  serviceSlug: text("service_slug").notNull(),
  family: text("family").notNull(),
  area: text("area").notNull(),
  clientType: text("client_type").notNull(), // anonymised: "Residential client", "Commercial office"...
  size: text("size"),
  budgetCents: integer("budget_cents"), // shown only if budgetShared
  budgetShared: boolean("budget_shared").notNull().default(false),
  deadline: text("deadline").notNull(),
  startDate: text("start_date"),
  requiredBadges: jsonb("required_badges").$type<string[]>().notNull().default([]),
  summary: text("summary").notNull(),
  status: text("status").notNull().default("open"), // draft | open | closed | awarded | cancelled
  createdBy: text("created_by"),
  isDemo: demo(),
  createdAt: createdAt(),
});

export const partnerQuotations = pgTable(
  "partner_quotations",
  {
    id: id(),
    opportunityId: text("opportunity_id").notNull().references(() => opportunities.id),
    partnerId: text("partner_id").notNull().references(() => partnerCompanies.id),
    priceCents: integer("price_cents").notNull(),
    scope: text("scope").notNull(),
    exclusions: text("exclusions"),
    durationDays: integer("duration_days"),
    staffing: text("staffing"),
    method: text("method"),
    validUntil: text("valid_until").notNull(),
    status: text("status").notNull().default("submitted"), // submitted | withdrawn | awarded | not_selected
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("pq_opp_partner_uq").on(t.opportunityId, t.partnerId)],
);

export const awards = pgTable("awards", {
  id: id(),
  opportunityId: text("opportunity_id").notNull().unique(),
  quotationId: text("quotation_id").notNull(),
  partnerId: text("partner_id").notNull(),
  awardedBy: text("awarded_by").notNull(),
  createdAt: createdAt(),
});

export const workOrders = pgTable("work_orders", {
  id: id(),
  ref: text("ref").notNull().unique(),
  opportunityId: text("opportunity_id"),
  bookingId: text("booking_id"),
  partnerId: text("partner_id"),
  employeeId: text("employee_id"),
  status: text("status").notNull().default("scheduled"), // scheduled | in_progress | evidence_submitted | signed_off | closed | issue
  scheduledDate: text("scheduled_date"),
  checkInAt: ts("check_in_at"),
  checkOutAt: ts("check_out_at"),
  signedOffAt: ts("signed_off_at"),
  issues: text("issues"),
  createdAt: createdAt(),
});

export const completionEvidence = pgTable("completion_evidence", {
  id: id(),
  workOrderId: text("work_order_id").notNull().references(() => workOrders.id),
  kind: text("kind").notNull(), // before | after | disposal_receipt | other
  attachmentId: text("attachment_id").notNull(),
  note: text("note"),
  lat: real("lat"),
  lng: real("lng"),
  createdAt: createdAt(),
});

export const payouts = pgTable("payouts", {
  id: id(),
  partnerId: text("partner_id").notNull(),
  workOrderId: text("work_order_id").notNull().unique(),
  partnerInvoiceRef: text("partner_invoice_ref"),
  grossCents: integer("gross_cents").notNull(),
  commissionCents: integer("commission_cents").notNull().default(0),
  netCents: integer("net_cents").notNull(),
  status: text("status").notNull().default("pending"), // pending | approved | paid
  paidAt: ts("paid_at"),
  createdAt: createdAt(),
});

/* ───────────────────────── Recruitment & workforce ───────────────────────── */

export const vacancies = pgTable("vacancies", {
  id: id(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  employmentType: text("employment_type").notNull(), // FULL_TIME | PART_TIME | TEMPORARY
  areas: jsonb("areas").$type<string[]>().notNull().default([]),
  summary: text("summary").notNull(),
  responsibilities: text("responsibilities").notNull(),
  requirements: text("requirements").notNull(),
  requiresReferences: boolean("requires_references").notNull().default(false),
  payText: text("pay_text"), // only when pay is approved
  status: text("status").notNull().default("draft"), // draft | open | closed
  postedAt: ts("posted_at"),
  closesAt: text("closes_at"),
  isDemo: demo(),
  createdAt: createdAt(),
});

export const jobApplications = pgTable("job_applications", {
  id: id(),
  ref: text("ref").notNull().unique(),
  vacancyId: text("vacancy_id").notNull().references(() => vacancies.id),
  userId: text("user_id").notNull().references(() => users.id),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  areas: jsonb("areas").$type<string[]>().notNull().default([]),
  availability: jsonb("availability").$type<string[]>().notNull().default([]),
  experienceYears: integer("experience_years").notNull().default(0),
  categories: jsonb("categories").$type<string[]>().notNull().default([]),
  skills: jsonb("skills").$type<string[]>().notNull().default([]),
  languages: jsonb("languages").$type<string[]>().notNull().default([]),
  referencesText: text("references_text"),
  cvAttachmentId: text("cv_attachment_id"),
  consentAt: ts("consent_at").notNull(),
  stage: text("stage").notNull().default("new"),
  rating: integer("rating"),
  isDemo: demo(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const interviews = pgTable("interviews", {
  id: id(),
  applicationId: text("application_id").notNull().references(() => jobApplications.id),
  scheduledAt: text("scheduled_at").notNull(), // ISO local (Africa/Nairobi)
  mode: text("mode").notNull().default("in_person"), // in_person | phone | video
  location: text("location"),
  status: text("status").notNull().default("invited"), // invited | accepted | reschedule_requested | completed | cancelled
  scorecard: jsonb("scorecard").$type<Record<string, number>>(),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const trainingModules = pgTable("training_modules", {
  id: id(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  body: text("body").notNull(),
  position: integer("position").notNull().default(0),
  required: boolean("required").notNull().default(true),
});

export const trainingCompletions = pgTable(
  "training_completions",
  {
    userId: text("user_id").notNull(),
    moduleId: text("module_id").notNull(),
    completedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.moduleId] })],
);

export const employees = pgTable("employees", {
  id: id(),
  userId: text("user_id").notNull().unique().references(() => users.id),
  applicationId: text("application_id"),
  employeeNo: text("employee_no").notNull().unique(),
  startDate: text("start_date"),
  status: text("status").notNull().default("onboarding"), // onboarding | active | inactive
  createdAt: createdAt(),
});

export const shifts = pgTable("shifts", {
  id: id(),
  employeeId: text("employee_id").notNull().references(() => employees.id),
  bookingId: text("booking_id"),
  date: text("date").notNull(),
  start: text("start_time").notNull(),
  end: text("end_time").notNull(),
  area: text("area").notNull(),
  status: text("status").notNull().default("scheduled"), // scheduled | in_progress | completed | cancelled | no_show
  breakMinutes: integer("break_minutes").notNull().default(0),
  clockInAt: ts("clock_in_at"),
  clockOutAt: ts("clock_out_at"),
  hoursSource: text("hours_source"), // clock | manual
  notes: text("notes"),
  createdBy: text("created_by"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("shifts_employee_date_idx").on(t.employeeId, t.date), index("shifts_date_idx").on(t.date)]);

/** One row per automatic job message (reminders, payment and review requests), so none is sent twice. */
export const jobMessages = pgTable("job_messages", {
  key: text("key").primaryKey(),
  bookingId: text("booking_id"),
  kind: text("kind").notNull(),
  createdAt: createdAt(),
}, (t) => [index("job_messages_booking_idx").on(t.bookingId)]);
