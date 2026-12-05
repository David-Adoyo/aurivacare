import "server-only";
import { count } from "drizzle-orm";
import type { Db } from "./index";
import * as s from "./schema";
import { hashPassword } from "../crypto";

/**
 * Demo seed for local/preview ONLY (never runs when APP_ENV=production).
 * Every row is flagged is_demo. No prices, ratings, reviews or statistics are
 * seeded: those must come from real operations.
 */
export const DEMO_PASSWORD = "Demo-Auvira-2026!";

export const DEMO_STAFF: { email: string; name: string; role: string }[] = [
  { email: "admin@demo.auvira.test", name: "Demo Super Admin", role: "super_admin" },
  { email: "ops@demo.auvira.test", name: "Demo Operations", role: "operations" },
  { email: "partners@demo.auvira.test", name: "Demo Partner Manager", role: "partner_manager" },
  { email: "recruit@demo.auvira.test", name: "Demo Recruitment", role: "recruitment" },
  { email: "support@demo.auvira.test", name: "Demo Support", role: "support" },
  { email: "finance@demo.auvira.test", name: "Demo Finance", role: "finance" },
  { email: "seo@demo.auvira.test", name: "Demo SEO Editor", role: "seo_editor" },
  { email: "audit@demo.auvira.test", name: "Demo Auditor", role: "auditor" },
];

export const DEMO_PHONES = {
  customer: "+254700000101",
  partner: "+254700000202",
  partner2: "+254700000203",
  applicant: "+254700000303",
  employee: "+254700000404",
  employee2: "+254700000405",
};

export async function seedIfEmpty(db: Db) {
  const [{ n }] = await db.select({ n: count() }).from(s.users);
  if (n > 0) return;

  const pw = hashPassword(DEMO_PASSWORD);
  for (const st of DEMO_STAFF) {
    const [u] = await db.insert(s.users).values({ email: st.email, name: st.name, passwordHash: pw, isDemo: true }).returning();
    await db.insert(s.userRoles).values({ userId: u.id, role: st.role, grantedBy: "seed" });
  }

  const [customer] = await db.insert(s.users).values({ phone: DEMO_PHONES.customer, name: "Demo Customer", email: "customer@demo.auvira.test", isDemo: true }).returning();
  await db.insert(s.userRoles).values({ userId: customer.id, role: "customer" });

  const [partnerUser] = await db.insert(s.users).values({ phone: DEMO_PHONES.partner, name: "Demo Partner Owner", isDemo: true }).returning();
  await db.insert(s.userRoles).values({ userId: partnerUser.id, role: "partner" });
  const [partner2User] = await db.insert(s.users).values({ phone: DEMO_PHONES.partner2, name: "Demo Second Partner", isDemo: true }).returning();
  await db.insert(s.userRoles).values({ userId: partner2User.id, role: "partner" });

  const [applicant] = await db.insert(s.users).values({ phone: DEMO_PHONES.applicant, name: "Demo Applicant", isDemo: true }).returning();
  await db.insert(s.userRoles).values({ userId: applicant.id, role: "applicant" });

  // Demo coverage (preview only) so the out-of-area check can be exercised.
  for (const name of ["Kilimani", "Kileleshwa", "Lavington", "Westlands", "Parklands", "Upper Hill", "Karen", "Langata", "South C", "Riverside"]) {
    await db.insert(s.serviceAreas).values({ name, isDemo: true });
  }

  await db.insert(s.featureFlags).values([
    { key: "customer_compare_providers", enabled: false, description: "Let customers compare partner quotes (off at launch)." },
    { key: "card_payments", enabled: false, description: "Card checkout via {{CARD_PROVIDER}}." },
    { key: "swahili", enabled: false, description: "Kiswahili content (structure ready, content pending)." },
  ]);

  // Verified demo partner (with badges) and an unverified one.
  const [p1] = await db
    .insert(s.partnerCompanies)
    .values({
      ownerUserId: partnerUser.id,
      name: "Demo Shine Facilities Ltd",
      registrationNo: "PVT-DEMO-0001",
      kraPin: "P000000000D",
      etimsCapable: true,
      contactName: "Demo Partner Owner",
      contactPhone: DEMO_PHONES.partner,
      officeArea: "Westlands",
      families: ["commercial-cleaning", "construction-cleaning", "debris-clearance", "specialist-cleaning"],
      areas: ["Westlands", "Kilimani", "Upper Hill", "Parklands"],
      staffCapacity: 25,
      equipment: "Scrubber-driers, extraction units, HEPA vacuums, waste truck (licensed)",
      status: "verified",
      termsAcceptedAt: new Date(),
      isDemo: true,
    })
    .returning();
  const nextYear = new Date(Date.now() + 300 * 86400e3).toISOString().slice(0, 10);
  await db.insert(s.partnerBadges).values([
    { partnerId: p1.id, badge: "verified_business" },
    { partnerId: p1.id, badge: "insured", expiresAt: nextYear },
    { partnerId: p1.id, badge: "waste_licence", expiresAt: nextYear },
  ]);
  await db.insert(s.partnerCompanies).values({
    ownerUserId: partner2User.id,
    name: "Demo Fresh Start Cleaners",
    registrationNo: "BN-DEMO-0002",
    kraPin: "A000000000D",
    families: ["commercial-cleaning", "residential-cleaning"],
    areas: ["Kilimani", "Lavington"],
    staffCapacity: 8,
    status: "submitted",
    termsAcceptedAt: new Date(),
    isDemo: true,
  });

  await db.insert(s.opportunities).values({
    ref: "OPP-DEMO-0001",
    serviceSlug: "post-construction-cleaning",
    family: "construction-cleaning",
    area: "Upper Hill",
    clientType: "Commercial developer",
    size: "4-storey office block, approx. 2,400 m²",
    deadline: new Date(Date.now() + 10 * 86400e3).toISOString().slice(0, 10),
    startDate: new Date(Date.now() + 21 * 86400e3).toISOString().slice(0, 10),
    requiredBadges: ["verified_business", "insured"],
    summary: "Builders' clean and final sparkle across four floors ahead of tenant handover. Glazing, ceilings, washrooms and car park included.",
    status: "open",
    isDemo: true,
  });

  await db.insert(s.vacancies).values({
    slug: "demo-residential-cleaning-professional",
    title: "Residential Cleaning Professional (demo listing)",
    employmentType: "FULL_TIME",
    areas: ["Kilimani", "Westlands", "Lavington"],
    summary: "Demo listing for preview only. Clean homes and apartments to the AUVIRA standard as part of a small team.",
    responsibilities: "Deliver regular and deep cleans using the AUVIRA method\nLook after equipment and supplies\nComplete job checklists and before/after photos",
    requirements: "At least one year of cleaning experience, or willingness to complete our training\nReliable, punctual and respectful in clients' homes\nComfortable using a smartphone for job checklists",
    requiresReferences: true,
    status: "open",
    postedAt: new Date(),
    isDemo: true,
  });

  await db.insert(s.trainingModules).values([
    { title: "The AUVIRA method", summary: "Top-to-bottom, dry-to-wet, clean-to-dirty.", body: "Work top to bottom so dust falls onto surfaces you have not cleaned yet. Dry methods before wet. Move from the cleanest area to the dirtiest so you never carry soil back.\n\nFinish every room with a walk-through against the checklist.", position: 1 },
    { title: "Safe chemical handling", summary: "Labels, dilution, PPE and the safety data sheet.", body: "Read the label and the safety data sheet before use. Dilute exactly as directed. Never mix products, especially bleach and ammonia or acids. Wear gloves and eye protection where the label says so. Store products closed, upright and away from food.", position: 2 },
    { title: "Colour-coded cloths", summary: "Prevent cross-contamination.", body: "Blue: general surfaces. Green: kitchens and food areas. Yellow: washroom basins and fittings. Red: toilets and urinals only. Never use a red cloth anywhere else.", position: 3 },
    { title: "In clients' homes", summary: "Respect, privacy and reporting.", body: "Arrive on time, introduce yourself and confirm the job. Do not open private drawers or documents. Report any damage immediately, even if small, through the app. Take before and after photos only of the areas you cleaned.", position: 4 },
  ]);

  const today = new Date().toISOString().slice(0, 10);
  await db.insert(s.bookings).values({
    ref: "AUV-DEMO-0001",
    customerId: customer.id,
    serviceSlug: "deep-cleaning",
    status: "submitted",
    area: "Kilimani",
    address: "Demo Apartments, Block B, Flat 4 (demo)",
    propertyType: "Apartment",
    bedrooms: 2,
    bathrooms: 2,
    frequency: "one_time",
    date: today,
    timeWindow: "Morning (8am–12pm)",
    contactName: "Demo Customer",
    contactPhone: DEMO_PHONES.customer,
    contactEmail: "customer@demo.auvira.test",
    instructions: "Demo booking created by the seed.",
    isDemo: true,
  });

  // Demo workforce: two employees with a spread of shifts around today (Nairobi).
  const day = (n: number) => new Date(Date.now() + 3 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
  const at = (d: string, t: string) => new Date(`${d}T${t}:00+03:00`);
  const staff = [] as { id: string }[];
  for (const [i, [phone, name]] of ([[DEMO_PHONES.employee, "Demo Cleaner Wanjiku"], [DEMO_PHONES.employee2, "Demo Cleaner Otieno"]] as const).entries()) {
    const [eu] = await db.insert(s.users).values({ phone, name, isDemo: true }).returning();
    await db.insert(s.userRoles).values({ userId: eu.id, role: "employee" });
    const [e] = await db.insert(s.employees).values({ userId: eu.id, employeeNo: `AUV-E90${i + 1}`, startDate: day(-30), status: "active" }).returning();
    staff.push(e);
  }
  const shift = (employeeId: string, d: string, start: string, end: string, area: string, extra: Partial<typeof s.shifts.$inferInsert> = {}) => ({ employeeId, date: d, start, end, area, breakMinutes: 60, ...extra });
  await db.insert(s.shifts).values([
    shift(staff[0].id, day(-2), "08:00", "17:00", "Kilimani", { status: "completed", hoursSource: "clock", clockInAt: at(day(-2), "08:04"), clockOutAt: at(day(-2), "17:10") }),
    shift(staff[0].id, day(-1), "08:00", "13:00", "Lavington", { breakMinutes: 0, status: "completed", hoursSource: "manual", clockInAt: at(day(-1), "08:00"), clockOutAt: at(day(-1), "12:30") }),
    shift(staff[0].id, day(0), "08:00", "17:00", "Westlands"),
    shift(staff[0].id, day(2), "09:00", "15:00", "Kileleshwa", { breakMinutes: 30 }),
    shift(staff[1].id, day(-1), "07:00", "16:00", "Hurlingham"),
    shift(staff[1].id, day(0), "10:00", "18:00", "Kilimani"),
    shift(staff[1].id, day(1), "08:00", "17:00", "Westlands"),
  ]);
}
