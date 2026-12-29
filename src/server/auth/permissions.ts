/**
 * Role × resource × action matrix (PERMISSIONS-MATRIX.md is generated from
 * this file). Enforced server-side on every staff query and mutation.
 */
export const STAFF_ROLES = [
  "super_admin",
  "operations",
  "partner_manager",
  "recruitment",
  "support",
  "finance",
  "seo_editor",
  "auditor",
] as const;
export const PORTAL_ROLES = ["customer", "partner", "applicant", "employee"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export type PortalRole = (typeof PORTAL_ROLES)[number];
export type Role = StaffRole | PortalRole;

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Administrator",
  operations: "Operations Manager",
  partner_manager: "Partner Manager",
  recruitment: "Recruitment Manager",
  support: "Customer Support",
  finance: "Finance",
  seo_editor: "SEO / Content Editor",
  auditor: "Read-only Auditor",
  customer: "Customer",
  partner: "Partner company",
  applicant: "Applicant",
  employee: "Employee",
};

/** No more than this many super administrators may exist (also enforced by a database trigger). */
export const SUPER_ADMIN_LIMIT = 2;

export const ROLE_DESCRIPTIONS: Record<StaffRole, string> = {
  super_admin: "Everything, including accounts, roles and settings",
  operations: "Bookings, quotes, work orders, complaints, shifts and settings",
  partner_manager: "Partner verification, opportunities and work orders",
  recruitment: "Applications, vacancies and training",
  support: "Support inbox, complaints and reviews",
  finance: "Payments, invoices, partner payouts and employee hours",
  seo_editor: "SEO manager only",
  auditor: "Read-only view for checks; no recruitment or contact details",
};

export type Resource =
  | "dashboard"
  | "bookings"
  | "customer_contact" // addresses + phone numbers
  | "quotes"
  | "opportunities"
  | "work_orders"
  | "partners"
  | "payments"
  | "invoices"
  | "payouts"
  | "recruitment"
  | "vacancies"
  | "training"
  | "reviews"
  | "complaints"
  | "support"
  | "settings"
  | "seo"
  | "flags"
  | "audit"
  | "users"
  | "letters"
  | "contracts"
  | "scheduling" // shifts, the scheduler and employee hours
  | "email"; // official email from company addresses

export type Action = "read" | "write" | "approve" | "reveal" | "export";

type Matrix = Partial<Record<Resource, Action[]>>;
const R: Action[] = ["read"];
const RW: Action[] = ["read", "write"];

export const MATRIX: Record<StaffRole, Matrix> = {
  super_admin: Object.fromEntries(
    (
      ["dashboard", "bookings", "customer_contact", "quotes", "opportunities", "work_orders", "partners", "payments", "invoices", "payouts", "recruitment", "vacancies", "training", "reviews", "complaints", "support", "settings", "seo", "flags", "audit", "users", "letters", "contracts", "scheduling", "email"] as Resource[]
    ).map((r) => [r, ["read", "write", "approve", "reveal", "export"] as Action[]]),
  ),
  operations: {
    dashboard: R,
    bookings: RW,
    customer_contact: ["read"],
    quotes: RW,
    opportunities: ["read", "write", "approve"],
    work_orders: RW,
    partners: R,
    reviews: RW,
    complaints: RW,
    support: R,
    settings: RW,
    payments: R,
    invoices: R,
    letters: RW,
    contracts: RW,
    scheduling: RW,
    email: RW,
  },
  partner_manager: {
    dashboard: R,
    bookings: R,
    opportunities: ["read", "write", "approve"],
    work_orders: RW,
    partners: ["read", "write", "approve"],
    payouts: R,
    letters: RW,
  },
  recruitment: {
    dashboard: R,
    recruitment: RW,
    vacancies: RW,
    training: RW,
    letters: RW,
  },
  support: {
    dashboard: R,
    bookings: R,
    customer_contact: ["reveal"], // masked by default; reveal is logged
    quotes: R,
    reviews: RW,
    complaints: RW,
    support: RW,
    payments: R,
    invoices: R,
    letters: RW,
    contracts: R,
  },
  finance: {
    dashboard: R,
    bookings: R,
    payments: ["read", "write", "approve"],
    invoices: ["read", "write", "export"],
    payouts: ["read", "write", "approve"],
    letters: R,
    contracts: R,
    scheduling: ["read", "export"],
    email: RW,
  },
  seo_editor: {
    seo: RW,
  },
  auditor: {
    dashboard: R,
    bookings: R,
    quotes: R,
    opportunities: R,
    work_orders: R,
    partners: R,
    payments: R,
    invoices: R,
    payouts: R,
    reviews: R,
    complaints: R,
    support: R,
    settings: R,
    seo: R,
    flags: R,
    audit: R,
    letters: R,
    contracts: R,
    // no recruitment, no customer_contact
  },
};

export function isStaffRole(r: string): r is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(r);
}

/** True if any of the roles grants the action on the resource. */
export function can(roles: readonly string[], resource: Resource, action: Action = "read"): boolean {
  return roles.some((r) => isStaffRole(r) && (MATRIX[r][resource] ?? []).includes(action));
}

export const ADMIN_NAV: { href: string; label: string; resource: Resource; group: string }[] = [
  { href: "/admin", label: "Dashboard", resource: "dashboard", group: "Overview" },
  { href: "/admin/bookings", label: "Bookings", resource: "bookings", group: "Operations" },
  { href: "/admin/quotes", label: "Quote requests", resource: "quotes", group: "Operations" },
  { href: "/admin/contracts", label: "Cleaning contracts", resource: "contracts", group: "Operations" },
  { href: "/admin/work-orders", label: "Work orders", resource: "work_orders", group: "Operations" },
  { href: "/admin/opportunities", label: "Opportunities", resource: "opportunities", group: "Partners" },
  { href: "/admin/partners", label: "Partner verification", resource: "partners", group: "Partners" },
  { href: "/admin/recruitment", label: "Recruitment", resource: "recruitment", group: "People" },
  { href: "/admin/vacancies", label: "Vacancies", resource: "vacancies", group: "People" },
  { href: "/admin/training", label: "Training", resource: "training", group: "People" },
  { href: "/admin/scheduler", label: "Scheduler", resource: "scheduling", group: "Workforce" },
  { href: "/admin/hours", label: "Hours", resource: "scheduling", group: "Workforce" },
  { href: "/admin/payments", label: "Payments", resource: "payments", group: "Finance" },
  { href: "/admin/invoices", label: "Invoices", resource: "invoices", group: "Finance" },
  { href: "/admin/payouts", label: "Payouts", resource: "payouts", group: "Finance" },
  { href: "/admin/reviews", label: "Reviews", resource: "reviews", group: "Customers" },
  { href: "/admin/complaints", label: "Complaints", resource: "complaints", group: "Customers" },
  { href: "/admin/support", label: "Support inbox", resource: "support", group: "Customers" },
  { href: "/admin/email", label: "Send email", resource: "email", group: "Customers" },
  { href: "/admin/letters", label: "Letter templates", resource: "letters", group: "System" },
  { href: "/admin/pricing", label: "Pricing", resource: "settings", group: "System" },
  { href: "/admin/settings", label: "Settings", resource: "settings", group: "System" },
  { href: "/admin/seo", label: "SEO manager", resource: "seo", group: "System" },
  { href: "/admin/flags", label: "Feature flags", resource: "flags", group: "System" },
  { href: "/admin/users", label: "Accounts & roles", resource: "users", group: "System" },
  { href: "/admin/audit", label: "Audit log", resource: "audit", group: "System" },
  { href: "/admin/password", label: "Change password", resource: "dashboard", group: "Account" },
];
