import { z } from "zod";
import { normalisePhone } from "./format";
import { ACCESS_OPTIONS, CONTRACT_FREQUENCIES, CONTRACT_SERVICES, WEEKDAYS, type ContractFrequency } from "./contracts";

/** Checkbox → boolean ("on"/"true"/true only; "false" stays false, unlike z.coerce.boolean). */
const checkbox = z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean());

/** Shared validation (client + server). Messages are written for customers. */
export const phone = z
  .string()
  .trim()
  .min(1, "Enter your phone number.")
  .transform((v, ctx) => {
    const n = normalisePhone(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Enter a Kenyan mobile number, e.g. 0712 345 678." });
      return z.NEVER;
    }
    return n;
  });

const optionalEmail = z
  .string()
  .trim()
  .max(160)
  .optional()
  .transform((v) => (v ? v.toLowerCase() : undefined))
  .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address.");

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");
const optDate = z.union([date, z.literal("")]).optional().transform((v) => v || undefined);
const intOpt = (max: number) =>
  z.union([z.literal(""), z.coerce.number().int().min(0).max(max)]).optional().transform((v) => (v === "" || v === undefined ? undefined : v));

export const FREQUENCIES = ["one_time", "weekly", "fortnightly", "monthly"] as const; // bookings are one-time; regular cleaning uses contracts
export const TIME_WINDOWS = ["Morning (8am–12pm)", "Afternoon (12pm–4pm)", "Evening (4pm–7pm)", "Any time"] as const;
export const ADDONS = ["Inside oven", "Inside fridge", "Interior windows", "Balcony", "Laundry & ironing", "Inside cabinets", "Wall spot-cleaning"] as const;

export const bookingSchema = z.object({
  serviceSlug: z.string().min(1, "Choose a service."),
  area: z.string().trim().min(2, "Enter your area or estate.").max(80),
  address: z.string().trim().min(5, "Enter the full address, building and unit.").max(300),
  propertyType: z.string().min(1, "Choose a property type."),
  bedrooms: intOpt(20),
  bathrooms: intOpt(20),
  sizeSqm: intOpt(100000),
  seats: intOpt(200),
  condition: z.enum(["light", "normal", "heavy"]).default("normal"),
  empty: checkbox,
  frequency: z.enum(FREQUENCIES).default("one_time"),
  date: optDate,
  flexible: checkbox,
  timeWindow: z.string().max(40).optional(),
  addons: z.array(z.enum(ADDONS)).default([]),
  instructions: z.string().trim().max(1500).optional(),
  contactName: z.string().trim().min(2, "Enter your name.").max(100),
  contactPhone: phone,
  contactEmail: optionalEmail,
  onsiteConfirmed: z.preprocess((v) => v === true || v === "on" || v === "true", z.literal(true, { message: "Please confirm that you, or someone you trust, will be there for the whole visit." })),
  onsiteName: z.string().trim().max(100).optional(),
  onsitePhone: z.string().trim().max(20).optional().transform((v) => (v ? normalisePhone(v) ?? "invalid" : undefined)),
})
  .refine((b) => b.flexible || !!b.date, { path: ["date"], message: "Choose a date or select Flexible." })
  .refine((b) => b.onsitePhone !== "invalid", { path: ["onsitePhone"], message: "Enter a Kenyan mobile number, e.g. 0712 345 678." })
  .refine((b) => !b.onsitePhone || !!b.onsiteName, { path: ["onsiteName"], message: "Enter the name of the person who will be there." });
export type BookingInput = z.input<typeof bookingSchema>;

export const contractRequestSchema = z
  .object({
    serviceSlug: z.enum(CONTRACT_SERVICES, { message: "Choose a service." }),
    organisation: z.string().trim().max(160).optional(),
    propertyType: z.string().min(1, "Choose a property type."),
    bedrooms: intOpt(50),
    bathrooms: intOpt(50),
    sizeSqm: intOpt(1_000_000),
    area: z.string().trim().min(2, "Enter the area or estate.").max(80),
    address: z.string().trim().min(5, "Enter the full address, building and unit.").max(300),
    frequency: z.enum(CONTRACT_FREQUENCIES.map((f) => f.value) as [ContractFrequency, ...ContractFrequency[]], { message: "Choose how often." }),
    visitDays: z.array(z.enum(WEEKDAYS)).default([]),
    timeWindow: z.string().max(40).optional(),
    termMonths: z.enum(["3", "6", "12"], { message: "Choose a contract length." }).transform(Number),
    startDate: date,
    access: z.enum(ACCESS_OPTIONS.map((a) => a.value) as [string, ...string[]], { message: "Tell us who lets the team in." }),
    onsiteName: z.string().trim().max(100).optional(),
    onsitePhone: z.string().trim().max(20).optional().transform((v) => (v ? normalisePhone(v) ?? "invalid" : undefined)),
    customerNotes: z.string().trim().max(2000).optional(),
    contactName: z.string().trim().min(2, "Enter your name.").max(100),
    contactPhone: phone,
    contactEmail: optionalEmail,
  })
  .refine((c) => c.access !== "onsite_contact" || !!c.onsiteName, { path: ["onsiteName"], message: "Enter the name of the person who will be there." })
  .refine((c) => c.access !== "onsite_contact" || (!!c.onsitePhone && c.onsitePhone !== "invalid"), { path: ["onsitePhone"], message: "Enter their Kenyan mobile number." })
  .refine((c) => c.onsitePhone !== "invalid", { path: ["onsitePhone"], message: "Enter a Kenyan mobile number, e.g. 0712 345 678." });

export const REQUIREMENTS = ["eTIMS invoice", "Written contract", "Insurance certificates", "Method statement", "Site induction", "Out-of-hours working"] as const;

export const quoteSchema = z.object({
  organisation: z.string().trim().max(160).optional(),
  contactName: z.string().trim().min(2, "Enter your name.").max(100),
  contactPhone: phone,
  contactEmail: optionalEmail,
  serviceSlug: z.string().optional(),
  projectType: z.string().min(1, "Choose a project type."),
  area: z.string().trim().min(2, "Enter the site area.").max(80),
  siteAddress: z.string().trim().min(5, "Enter the site address.").max(300),
  scope: z.string().trim().min(20, "Describe the scope in a little more detail (20+ characters).").max(4000),
  siteSize: z.string().trim().max(120).optional(),
  startDate: optDate,
  deadline: optDate,
  accessHours: z.string().trim().max(200).optional(),
  budgetKes: intOpt(1_000_000_000),
  requirements: z.array(z.enum(REQUIREMENTS)).default([]),
  buyerKraPin: z.string().trim().toUpperCase().regex(/^[AP]\d{9}[A-Z]$/, "KRA PINs look like P051234567X.").optional().or(z.literal("").transform(() => undefined)),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(100),
  email: optionalEmail,
  phone: z.string().trim().max(20).optional().transform((v) => (v ? normalisePhone(v) ?? undefined : undefined)),
  topic: z.enum(["Booking", "Quote", "Partner", "Careers", "Complaint", "Other"]),
  body: z.string().trim().min(10, "Tell us a little more (10+ characters).").max(4000),
});

export const partnerSchema = z.object({
  name: z.string().trim().min(2, "Enter the registered company name.").max(160),
  registrationNo: z.string().trim().min(3, "Enter the registration number.").max(60),
  kraPin: z.string().trim().toUpperCase().regex(/^[AP]\d{9}[A-Z]$/, "KRA PINs look like P051234567X."),
  etimsCapable: checkbox,
  contactName: z.string().trim().min(2, "Enter a contact person.").max(100),
  contactPhone: phone,
  contactEmail: optionalEmail,
  officeArea: z.string().trim().min(2, "Enter your office location.").max(80),
  families: z.array(z.string()).min(1, "Choose at least one service category."),
  areas: z.array(z.string()).min(1, "Choose at least one operating area."),
  staffCapacity: z.coerce.number().int().min(1, "Enter your staff capacity.").max(100000),
  equipment: z.string().trim().max(2000).optional(),
  references: z.string().trim().max(2000).optional(),
});

export const quotationSchema = z.object({
  priceKes: z.coerce.number().positive("Enter your price in KES.").max(1_000_000_000),
  scope: z.string().trim().min(20, "Describe the scope (20+ characters).").max(4000),
  exclusions: z.string().trim().max(2000).optional(),
  durationDays: z.coerce.number().int().min(1).max(3650),
  staffing: z.string().trim().min(2, "Describe proposed staffing.").max(500),
  method: z.string().trim().max(4000).optional(),
  validUntil: date,
});

export const applicationSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100),
  phone,
  email: optionalEmail,
  areas: z.array(z.string()).min(1, "Choose at least one area."),
  availability: z.array(z.string()).min(1, "Choose when you can work."),
  experienceYears: z.coerce.number().int().min(0).max(60),
  categories: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  languages: z.array(z.string()).min(1, "Choose at least one language."),
  referencesText: z.string().trim().max(2000).optional(),
  consent: z.literal("on", { message: "You need to agree to the applicant privacy notice to apply." }),
});

/** Turn FormData into an object, collecting repeated keys (checkbox groups) as arrays. */
export function formToObject(fd: FormData, arrays: string[] = []): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const k of new Set(fd.keys())) {
    if (k.startsWith("$")) continue;
    const all = fd.getAll(k).filter((v) => typeof v === "string") as string[];
    o[k] = arrays.includes(k) ? all : all[0];
  }
  for (const k of arrays) o[k] ??= [];
  return o;
}

export type FieldErrors = Record<string, string>;
export function fieldErrors(e: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const i of e.issues) {
    const k = String(i.path[0] ?? "_");
    out[k] ??= i.message;
  }
  return out;
}
