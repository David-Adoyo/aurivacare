import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { audit } from "./audit";
import { can, type Resource } from "./auth/permissions";
import type { SessionUser } from "./auth/session";
import { findLetterTemplate, LETTER_TEMPLATES, type LetterContext, type LetterTemplate } from "@/content/letters";
import { findService } from "@/config/services";
import type { Business } from "@/config/business";
import { formatDate, formatKES, humanise } from "@/lib/format";

/** The resource a staff member needs to read to write letters about a record. */
export const CONTEXT_RESOURCE: Record<LetterContext, Resource> = {
  booking: "bookings",
  quote: "quotes",
  complaint: "complaints",
  application: "recruitment",
  partner: "partners",
  none: "letters",
};

export type ResolvedTemplate = LetterTemplate & { edited: boolean; updatedAt: Date | null };

/** Default template merged with any wording saved in Admin → Letters. */
export async function getLetterTemplate(key: string): Promise<ResolvedTemplate | null> {
  const t = findLetterTemplate(key);
  if (!t) return null;
  const db = await getDb();
  const [o] = await db.select().from(schema.letterTemplates).where(eq(schema.letterTemplates.key, key));
  return o ? { ...t, subject: o.subject, body: o.body, edited: true, updatedAt: o.updatedAt } : { ...t, edited: false, updatedAt: null };
}

export async function listLetterTemplates(): Promise<ResolvedTemplate[]> {
  const db = await getDb();
  const overrides = await db.select().from(schema.letterTemplates);
  return LETTER_TEMPLATES.map((t) => {
    const o = overrides.find((x) => x.key === t.key);
    return o ? { ...t, subject: o.subject, body: o.body, edited: true, updatedAt: o.updatedAt } : { ...t, edited: false, updatedAt: null };
  });
}

export function canUseLetters(roles: readonly string[], context: LetterContext, action: "read" | "write" = "read") {
  return can(roles, "letters", action) && can(roles, CONTEXT_RESOURCE[context], action);
}

export type LetterData = {
  fields: Record<string, string>;
  recipient: { name: string; lines: string[] } | null;
  reference?: string;
  back: { href: string; label: string };
};

const first = (name: string | null | undefined) => (name ?? "").trim().split(/\s+/)[0] || "";
const serviceName = (slug: string | null | undefined) => (slug ? findService(slug)?.service.name ?? humanise(slug) : "");

function companyFields(b: Business): Record<string, string> {
  const domain = b.str("DOMAIN");
  return {
    today: formatDate(new Date()),
    "company.name": b.str("LEGAL_ENTITY") ?? "AUVIRA CARE",
    "company.phone": b.str("PHONE") ?? "",
    "company.email": b.str("SUPPORT_EMAIL") ?? "",
    "company.website": domain ? `www.${domain.replace(/^www\./, "")}` : "",
    "company.address": b.str("OFFICE_ADDRESS") ?? "",
    "company.hours": b.str("SUPPORT_HOURS") ?? "",
    "signatory.name": b.str("SIGNATORY_NAME") ?? "",
    "signatory.title": b.str("SIGNATORY_TITLE") ?? "",
  };
}

/**
 * Customer addresses on letters follow the contact-details rules: roles that may
 * read contact details see them; roles that may only reveal them get the reveal
 * logged; others get a letter without the address block.
 */
async function contactAllowed(u: SessionUser, kind: string, id: string) {
  if (can(u.roles, "customer_contact", "read")) return true;
  if (can(u.roles, "customer_contact", "reveal")) {
    await audit({ id: u.id, roles: u.roles }, "reveal_contact", kind, id, { reason: "letter" });
    return true;
  }
  return false;
}

/** Fill a template's fields from a real record. Returns null if the record does not exist. */
export async function letterDataFor(context: LetterContext, recordId: string | undefined, u: SessionUser, b: Business): Promise<LetterData | null> {
  const db = await getDb();
  const base = companyFields(b);
  if (context === "none") return { fields: base, recipient: null, back: { href: "/admin/letters", label: "Back to letters" } };
  if (!recordId) return null;

  if (context === "booking") {
    const [bk] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, recordId));
    if (!bk) return null;
    const contact = await contactAllowed(u, "booking", bk.id);
    return {
      fields: {
        ...base,
        "customer.name": bk.contactName,
        "customer.first_name": first(bk.contactName),
        "booking.ref": bk.ref,
        "booking.service": serviceName(bk.serviceSlug),
        "booking.date": bk.date ? formatDate(bk.date) : "",
        "booking.time": bk.timeWindow ? humanise(bk.timeWindow) : "",
        "booking.address": contact ? `${bk.address}, ${bk.area}` : bk.area,
        "booking.price": bk.priceCents ? formatKES(bk.priceCents) : "",
        "booking.deposit": bk.depositCents ? formatKES(bk.depositCents) : "",
        "policy.cancellation": b.str("CANCELLATION_POLICY") ?? "",
      },
      recipient: { name: bk.contactName, lines: contact ? [bk.address, `${bk.area}, Nairobi`, bk.contactEmail ?? ""].filter(Boolean) : [`${bk.area}, Nairobi`] },
      reference: bk.ref,
      back: { href: `/admin/bookings/${bk.id}`, label: "Back to booking" },
    };
  }

  if (context === "quote") {
    const [qr] = await db.select().from(schema.quoteRequests).where(eq(schema.quoteRequests.id, recordId));
    if (!qr) return null;
    const [quote] = await db.select().from(schema.quotes).where(eq(schema.quotes.quoteRequestId, qr.id)).orderBy(desc(schema.quotes.createdAt)).limit(1);
    const contact = await contactAllowed(u, "quote_request", qr.id);
    const address = contact ? `${qr.siteAddress}, ${qr.area}` : qr.area;
    return {
      fields: {
        ...base,
        "client.name": qr.contactName,
        "client.first_name": first(qr.contactName),
        "client.organisation": qr.organisation ?? "",
        "client.address": address,
        "quote.number": quote?.number ?? "",
        "quote.ref": qr.ref,
        "quote.project": qr.projectType,
        "quote.scope": quote?.scope ?? qr.scope,
        "quote.total": quote ? formatKES(quote.amountCents) : "",
        "quote.deposit": quote?.depositCents ? formatKES(quote.depositCents) : "",
        "quote.valid_until": quote ? formatDate(quote.validUntil) : "",
        "quote.start_date": qr.startDate ? formatDate(qr.startDate) : "",
        "quote.access": qr.accessHours ?? "",
      },
      recipient: {
        name: qr.organisation ?? qr.contactName,
        lines: [qr.organisation ? `Attn: ${qr.contactName}` : "", ...(contact ? [qr.siteAddress, `${qr.area}, Nairobi`, qr.contactEmail ?? ""] : [`${qr.area}, Nairobi`])].filter(Boolean),
      },
      reference: quote?.number ?? qr.ref,
      back: { href: `/admin/quotes/${qr.id}`, label: "Back to quote request" },
    };
  }

  if (context === "complaint") {
    const [c] = await db.select().from(schema.complaints).where(eq(schema.complaints.id, recordId));
    if (!c) return null;
    const [bk] = c.bookingId ? await db.select().from(schema.bookings).where(eq(schema.bookings.id, c.bookingId)) : [];
    const [cust] = await db.select().from(schema.users).where(eq(schema.users.id, c.customerId));
    const name = bk?.contactName ?? cust?.name ?? "Customer";
    const contact = bk ? await contactAllowed(u, "booking", bk.id) : false;
    const ref = `CMP-${c.id.slice(0, 8).toUpperCase()}`;
    return {
      fields: {
        ...base,
        "customer.name": name,
        "customer.first_name": first(name),
        "complaint.ref": ref,
        "complaint.kind": humanise(c.kind).toLowerCase(),
        "complaint.date": formatDate(c.createdAt),
        "complaint.resolution": c.resolution ?? "",
        "booking.ref": bk?.ref ?? "",
        "booking.service": serviceName(bk?.serviceSlug),
        "booking.date": bk?.date ? formatDate(bk.date) : "",
      },
      recipient: { name, lines: bk ? (contact ? [bk.address, `${bk.area}, Nairobi`, bk.contactEmail ?? ""] : [`${bk.area}, Nairobi`]).filter(Boolean) : [] },
      reference: ref,
      back: { href: "/admin/complaints", label: "Back to complaints" },
    };
  }

  if (context === "application") {
    const [a] = await db.select().from(schema.jobApplications).where(eq(schema.jobApplications.id, recordId));
    if (!a) return null;
    const [[v], [iv]] = await Promise.all([
      db.select().from(schema.vacancies).where(eq(schema.vacancies.id, a.vacancyId)),
      db.select().from(schema.interviews).where(eq(schema.interviews.applicationId, a.id)).orderBy(desc(schema.interviews.createdAt)).limit(1),
    ]);
    const at = iv?.scheduledAt ? new Date(iv.scheduledAt) : null;
    return {
      fields: {
        ...base,
        "applicant.name": a.fullName,
        "applicant.first_name": first(a.fullName),
        "application.ref": a.ref,
        "vacancy.title": v?.title ?? "",
        "vacancy.type": v ? humanise(v.employmentType) : "",
        "vacancy.pay": v?.payText ?? "",
        "interview.date": at ? formatDate(at) : "",
        "interview.time": at ? at.toLocaleTimeString("en-GB", { timeZone: "Africa/Nairobi", hour: "2-digit", minute: "2-digit" }) : "",
        "interview.mode": iv ? humanise(iv.mode) : "",
        "interview.location": iv?.location ?? "",
      },
      recipient: { name: a.fullName, lines: [a.email ?? "", a.phone].filter(Boolean) },
      reference: a.ref,
      back: { href: `/admin/recruitment/${a.id}`, label: "Back to application" },
    };
  }

  // partner
  const [p] = await db.select().from(schema.partnerCompanies).where(eq(schema.partnerCompanies.id, recordId));
  if (!p) return null;
  return {
    fields: {
      ...base,
      "partner.name": p.name,
      "partner.contact": p.contactName ?? "",
      "partner.contact_first_name": first(p.contactName),
      "partner.registration": p.registrationNo ?? "",
      "partner.kra_pin": p.kraPin ?? "",
    },
    recipient: { name: p.name, lines: [p.contactName ? `Attn: ${p.contactName}` : "", p.officeArea ? `${p.officeArea}, Nairobi` : "", p.contactEmail ?? ""].filter(Boolean) },
    reference: p.registrationNo ?? undefined,
    back: { href: `/admin/partners/${p.id}`, label: "Back to partner" },
  };
}

/** Example values for previewing a template without a real record. */
export function sampleLetterData(context: LetterContext, b: Business): LetterData {
  const base = companyFields(b);
  const samples: Record<LetterContext, Record<string, string>> = {
    booking: { "customer.name": "Wanjiku Kamau", "customer.first_name": "Wanjiku", "booking.ref": "AUV-7K2M9Q", "booking.service": "Deep cleaning", "booking.date": "12 Jan 2027", "booking.time": "Morning (8am–12pm)", "booking.address": "Apartment 4B, Riverside Drive, Kileleshwa", "booking.price": "KES 12,500", "booking.deposit": "KES 3,000", "policy.cancellation": b.str("CANCELLATION_POLICY") ?? "" },
    quote: { "client.name": "James Otieno", "client.first_name": "James", "client.organisation": "Acacia Properties Ltd", "client.address": "Westlands Business Park, Westlands", "quote.number": "AUV-QUO-2027-00012", "quote.ref": "AUV-Q4T8LP", "quote.project": "Post-construction cleaning", "quote.scope": "Full post-construction clean of four office floors, including window glass, floors and washrooms.", "quote.total": "KES 248,000", "quote.deposit": "KES 74,400", "quote.valid_until": "15 Feb 2027", "quote.start_date": "1 Feb 2027", "quote.access": "Weekdays 7am–6pm" },
    complaint: { "customer.name": "Wanjiku Kamau", "customer.first_name": "Wanjiku", "complaint.ref": "CMP-3F9A21C0", "complaint.kind": "quality issue", "complaint.date": "13 Jan 2027", "complaint.resolution": "Our team returned on 14 January and re-cleaned the kitchen and bathrooms at no charge.", "booking.ref": "AUV-7K2M9Q", "booking.service": "Deep cleaning", "booking.date": "12 Jan 2027" },
    application: { "applicant.name": "Grace Achieng", "applicant.first_name": "Grace", "application.ref": "APP-5H2K8R", "vacancy.title": "Residential Cleaning Specialist", "vacancy.type": "Full time", "vacancy.pay": "KES 28,000 per month", "interview.date": "20 Jan 2027", "interview.time": "10:00", "interview.mode": "In person", "interview.location": "AUVIRA CARE office, Kilimani" },
    partner: { "partner.name": "Sparkle Pro Services Ltd", "partner.contact": "Peter Mwangi", "partner.contact_first_name": "Peter", "partner.registration": "PVT-2019-0456", "partner.kra_pin": "P051234567X" },
    none: {},
  };
  const recipients: Record<LetterContext, LetterData["recipient"]> = {
    booking: { name: "Wanjiku Kamau", lines: ["Apartment 4B, Riverside Drive", "Kileleshwa, Nairobi"] },
    quote: { name: "Acacia Properties Ltd", lines: ["Attn: James Otieno", "Westlands Business Park", "Westlands, Nairobi"] },
    complaint: { name: "Wanjiku Kamau", lines: ["Apartment 4B, Riverside Drive", "Kileleshwa, Nairobi"] },
    application: { name: "Grace Achieng", lines: ["grace@example.com"] },
    partner: { name: "Sparkle Pro Services Ltd", lines: ["Attn: Peter Mwangi", "Industrial Area, Nairobi"] },
    none: null,
  };
  return { fields: { ...base, ...samples[context] }, recipient: recipients[context], reference: "SAMPLE", back: { href: "/admin/letters", label: "Back to letters" } };
}
