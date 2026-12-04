import "server-only";
import { and, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import { getDb, schema } from "../db";
import { audit, recordStatus, type Actor } from "../audit";
import { reference } from "../crypto";
import { notify, notifyUser } from "../notify";
import { grantRole } from "../auth/session";
import { saveUpload } from "../storage";
import { DomainError } from "./commerce";
import { OPPORTUNITY_TRANSITIONS, WORK_ORDER_TRANSITIONS } from "@/lib/states";
import { findService } from "@/config/services";
import { todayNairobi } from "@/lib/format";
import type { partnerSchema, quotationSchema } from "@/lib/schemas";
import type { z } from "zod";

/**
 * Partner marketplace (Masterplan §9). AUVIRA CARE mediates every job: partners
 * see anonymised, area-level opportunity data and never the client's name,
 * phone or address until AUVIRA CARE awards them the work.
 */

type Owner = { id: string; roles: string[] };

export const DOC_TYPES: Record<string, { label: string; required: boolean; badge?: string; expires?: boolean }> = {
  registration: { label: "Certificate of incorporation / business registration", required: true, badge: "verified_business" },
  kra_pin: { label: "KRA PIN certificate", required: true },
  tax_compliance: { label: "Tax compliance certificate", required: true, expires: true },
  business_permit: { label: "County single business permit", required: true, expires: true },
  insurance: { label: "Public liability insurance", required: false, badge: "insured", expires: true },
  waste_licence: { label: "NEMA waste-handling licence", required: false, badge: "waste_licence", expires: true },
  pest_control: { label: "PCPB pest-control licence", required: false, badge: "pest_control", expires: true },
  work_at_height: { label: "Work-at-height certification", required: false, badge: "work_at_height", expires: true },
};

export const BADGE_LABELS: Record<string, string> = {
  verified_business: "Verified business",
  insured: "Insured",
  waste_licence: "Licensed waste handler",
  pest_control: "Licensed pest control",
  work_at_height: "Work at height",
};

/* ───────────── Registration & verification ───────────── */

export async function partnerForUser(userId: string) {
  const db = await getDb();
  const [p] = await db.select().from(schema.partnerCompanies).where(eq(schema.partnerCompanies.ownerUserId, userId));
  return p ?? null;
}

export async function registerPartner(user: Owner, input: z.output<typeof partnerSchema>) {
  const db = await getDb();
  const existing = await partnerForUser(user.id);
  const values = {
    name: input.name,
    registrationNo: input.registrationNo,
    kraPin: input.kraPin,
    etimsCapable: input.etimsCapable,
    contactName: input.contactName,
    contactPhone: input.contactPhone,
    contactEmail: input.contactEmail ?? null,
    officeArea: input.officeArea,
    families: input.families,
    areas: input.areas,
    staffCapacity: input.staffCapacity,
    equipment: input.equipment ?? null,
    references: input.references ?? null,
    termsAcceptedAt: new Date(),
    updatedAt: new Date(),
  };
  if (existing) {
    if (!["draft", "submitted", "rejected"].includes(existing.status)) throw new DomainError("Your company profile is under review or verified. Contact the partner team to change it.");
    await db.update(schema.partnerCompanies).set({ ...values, status: "submitted" }).where(eq(schema.partnerCompanies.id, existing.id));
    await recordStatus(user, "partner", existing.id, existing.status, "submitted");
    return { ...existing, ...values, status: "submitted" };
  }
  const [p] = await db.insert(schema.partnerCompanies).values({ ...values, ownerUserId: user.id, status: "submitted" }).returning();
  await grantRole(user.id, "partner");
  await recordStatus(user, "partner", p.id, null, "submitted");
  await notifyUser({ id: user.id, phone: input.contactPhone, email: input.contactEmail }, "partner_registered", "Partner application received", `Thank you, ${input.name}. Upload your documents so we can verify your company.`);
  return p;
}

export async function uploadPartnerDocument(user: Owner, docType: string, file: File, expiresAt?: string) {
  if (!DOC_TYPES[docType]) throw new DomainError("Choose a document type.");
  if (DOC_TYPES[docType].expires && !expiresAt) throw new DomainError("Enter the document's expiry date.");
  const p = await partnerForUser(user.id);
  if (!p) throw new DomainError("Register your company first.");
  const db = await getDb();
  const [doc] = await db.insert(schema.partnerDocuments).values({ partnerId: p.id, docType, expiresAt: expiresAt || null }).returning();
  const attachmentId = await saveUpload(file, { type: "partner_document", id: doc.id }, user.id);
  await db.update(schema.partnerDocuments).set({ attachmentId }).where(eq(schema.partnerDocuments.id, doc.id));
  await audit(user, "upload", "partner_document", doc.id, { docType });
  return doc;
}

export async function reviewDocument(actor: Actor, docId: string, decision: "approved" | "rejected" | "more_info", note?: string) {
  const db = await getDb();
  const [doc] = await db.select().from(schema.partnerDocuments).where(eq(schema.partnerDocuments.id, docId));
  if (!doc) throw new DomainError("Document not found.", "not_found");
  await db.update(schema.partnerDocuments).set({ status: decision, note: note ?? null, reviewerId: actor?.id ?? null, reviewedAt: new Date() }).where(eq(schema.partnerDocuments.id, docId));
  await recordStatus(actor, "partner_document", docId, doc.status, decision, note);
  const badge = DOC_TYPES[doc.docType]?.badge;
  if (decision === "approved" && badge) {
    await db.update(schema.partnerBadges).set({ revokedAt: new Date() }).where(and(eq(schema.partnerBadges.partnerId, doc.partnerId), eq(schema.partnerBadges.badge, badge), isNull(schema.partnerBadges.revokedAt)));
    await db.insert(schema.partnerBadges).values({ partnerId: doc.partnerId, badge, sourceDocumentId: doc.id, expiresAt: doc.expiresAt });
  }
  const [p] = await db.select().from(schema.partnerCompanies).where(eq(schema.partnerCompanies.id, doc.partnerId));
  if (p) await notify({ userId: p.ownerUserId, channel: "in_app", template: "partner_document_reviewed", subject: "Document reviewed", body: `${DOC_TYPES[doc.docType]?.label ?? doc.docType}: ${decision.replace("_", " ")}${note ? `. ${note}` : ""}.` });
}

export async function setPartnerStatus(actor: Actor, partnerId: string, to: "under_review" | "verified" | "rejected" | "suspended", note?: string) {
  const db = await getDb();
  const [p] = await db.select().from(schema.partnerCompanies).where(eq(schema.partnerCompanies.id, partnerId));
  if (!p) throw new DomainError("Partner not found.", "not_found");
  if (to === "verified") {
    const docs = await db.select().from(schema.partnerDocuments).where(eq(schema.partnerDocuments.partnerId, partnerId));
    const missing = Object.entries(DOC_TYPES)
      .filter(([k, d]) => d.required && !docs.some((x) => x.docType === k && x.status === "approved"))
      .map(([, d]) => d.label);
    if (missing.length && !p.isDemo) throw new DomainError(`Approve the required documents first: ${missing.join("; ")}.`);
  }
  await db.update(schema.partnerCompanies).set({ status: to, updatedAt: new Date() }).where(eq(schema.partnerCompanies.id, partnerId));
  await recordStatus(actor, "partner", partnerId, p.status, to, note);
  await notify({ userId: p.ownerUserId, channel: "in_app", template: "partner_status", subject: "Partner status updated", body: `Your partner status is now: ${to.replace("_", " ")}.${note ? ` ${note}` : ""}` });
}

/** Badges that are granted, not revoked and not expired today. */
export async function validBadges(partnerId: string): Promise<string[]> {
  const db = await getDb();
  const today = todayNairobi();
  const rows = await db.select().from(schema.partnerBadges).where(and(eq(schema.partnerBadges.partnerId, partnerId), isNull(schema.partnerBadges.revokedAt)));
  return [...new Set(rows.filter((b) => !b.expiresAt || b.expiresAt >= today).map((b) => b.badge))];
}

/* ───────────── Opportunities (masked) ───────────── */

/** The only opportunity fields a partner may ever see before award. */
export type MaskedOpportunity = {
  id: string;
  ref: string;
  serviceSlug: string;
  serviceName: string;
  family: string;
  area: string;
  clientType: string;
  size: string | null;
  budgetCents: number | null;
  deadline: string;
  startDate: string | null;
  requiredBadges: string[];
  summary: string;
  status: string;
};

function mask(o: typeof schema.opportunities.$inferSelect): MaskedOpportunity {
  return {
    id: o.id,
    ref: o.ref,
    serviceSlug: o.serviceSlug,
    serviceName: findService(o.serviceSlug)?.service.name ?? o.serviceSlug,
    family: o.family,
    area: o.area,
    clientType: o.clientType,
    size: o.size,
    budgetCents: o.budgetShared ? o.budgetCents : null,
    deadline: o.deadline,
    startDate: o.startDate,
    requiredBadges: o.requiredBadges,
    summary: o.summary,
    status: o.status,
  };
}

export async function isEligible(partner: typeof schema.partnerCompanies.$inferSelect, o: typeof schema.opportunities.$inferSelect, badges?: string[]) {
  if (partner.status !== "verified") return false;
  const b = badges ?? (await validBadges(partner.id));
  return partner.families.includes(o.family) && partner.areas.includes(o.area) && o.requiredBadges.every((r) => b.includes(r));
}

export async function eligibleOpportunities(partnerId: string): Promise<MaskedOpportunity[]> {
  const db = await getDb();
  const [partner] = await db.select().from(schema.partnerCompanies).where(eq(schema.partnerCompanies.id, partnerId));
  if (!partner || partner.status !== "verified") return [];
  const badges = await validBadges(partnerId);
  const open = await db.select().from(schema.opportunities).where(eq(schema.opportunities.status, "open")).orderBy(schema.opportunities.deadline);
  const today = todayNairobi();
  const out: MaskedOpportunity[] = [];
  for (const o of open) if (o.deadline >= today && (await isEligible(partner, o, badges))) out.push(mask(o));
  return out;
}

/**
 * Opportunity detail for a partner. Client identity and the exact address are
 * returned ONLY when this partner holds the award.
 */
export async function opportunityForPartner(partnerId: string, oppId: string) {
  const db = await getDb();
  const [o] = await db.select().from(schema.opportunities).where(eq(schema.opportunities.id, oppId));
  const [partner] = await db.select().from(schema.partnerCompanies).where(eq(schema.partnerCompanies.id, partnerId));
  if (!o || !partner) return null;
  const [award] = await db.select().from(schema.awards).where(eq(schema.awards.opportunityId, o.id));
  const [myQuote] = await db.select().from(schema.partnerQuotations).where(and(eq(schema.partnerQuotations.opportunityId, o.id), eq(schema.partnerQuotations.partnerId, partnerId)));
  const awardedToMe = award?.partnerId === partnerId;
  if (!awardedToMe && !myQuote && !(o.status === "open" && (await isEligible(partner, o)))) return null;
  let client: { name: string; phone: string; address: string; organisation?: string | null } | null = null;
  if (awardedToMe) {
    if (o.quoteRequestId) {
      const [qr] = await db.select().from(schema.quoteRequests).where(eq(schema.quoteRequests.id, o.quoteRequestId));
      if (qr) client = { name: qr.contactName, phone: qr.contactPhone, address: qr.siteAddress, organisation: qr.organisation };
    } else if (o.bookingId) {
      const [b] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, o.bookingId));
      if (b) client = { name: b.contactName, phone: b.contactPhone, address: b.address };
    }
  }
  const [wo] = awardedToMe ? await db.select().from(schema.workOrders).where(eq(schema.workOrders.opportunityId, o.id)) : [];
  return { opportunity: mask(o), myQuote: myQuote ?? null, awardedToMe, awardedToOther: !!award && !awardedToMe, client, workOrder: wo ?? null };
}

export async function publishOpportunity(
  actor: Actor,
  input: { quoteRequestId?: string; bookingId?: string; serviceSlug: string; area: string; clientType: string; size?: string; budgetCents?: number | null; budgetShared?: boolean; deadline: string; startDate?: string; requiredBadges: string[]; summary: string },
) {
  const svc = findService(input.serviceSlug);
  if (!svc) throw new DomainError("Choose a service.");
  if (svc.service.regulated && !input.requiredBadges.includes("pest_control")) input.requiredBadges.push("pest_control");
  const db = await getDb();
  const [o] = await db
    .insert(schema.opportunities)
    .values({
      ref: reference("OPP"),
      quoteRequestId: input.quoteRequestId ?? null,
      bookingId: input.bookingId ?? null,
      serviceSlug: input.serviceSlug,
      family: svc.family.slug,
      area: input.area,
      clientType: input.clientType,
      size: input.size ?? null,
      budgetCents: input.budgetCents ?? null,
      budgetShared: !!input.budgetShared,
      deadline: input.deadline,
      startDate: input.startDate ?? null,
      requiredBadges: input.requiredBadges,
      summary: input.summary,
      status: "open",
      createdBy: actor?.id ?? null,
    })
    .returning();
  await recordStatus(actor, "opportunity", o.id, null, "open");
  if (input.quoteRequestId) {
    await db.update(schema.quoteRequests).set({ status: "published" }).where(eq(schema.quoteRequests.id, input.quoteRequestId));
  }
  // Notify eligible partners (in-app; SMS when live).
  const partners = await db.select().from(schema.partnerCompanies).where(eq(schema.partnerCompanies.status, "verified"));
  for (const p of partners) {
    if (await isEligible(p, o)) {
      await notify({ userId: p.ownerUserId, channel: "in_app", template: "opportunity_new", subject: "New opportunity", body: `New ${svc.service.name.toLowerCase()} opportunity in ${o.area} (${o.ref}). Quotes close ${o.deadline}.` });
    }
  }
  return o;
}

export async function setOpportunityStatus(actor: Actor, oppId: string, to: string) {
  const db = await getDb();
  const [o] = await db.select().from(schema.opportunities).where(eq(schema.opportunities.id, oppId));
  if (!o) throw new DomainError("Opportunity not found.", "not_found");
  if (!OPPORTUNITY_TRANSITIONS[o.status]?.includes(to)) throw new DomainError(`An opportunity cannot move from ${o.status} to ${to}.`);
  await db.update(schema.opportunities).set({ status: to }).where(eq(schema.opportunities.id, oppId));
  await recordStatus(actor, "opportunity", oppId, o.status, to);
}

/* ───────────── Quotations ───────────── */

export async function submitQuotation(user: Owner, oppId: string, input: z.output<typeof quotationSchema>) {
  const partner = await partnerForUser(user.id);
  if (!partner) throw new DomainError("Register your company first.");
  const db = await getDb();
  const [o] = await db.select().from(schema.opportunities).where(eq(schema.opportunities.id, oppId));
  if (!o || o.status !== "open") throw new DomainError("This opportunity is not open for quotes.");
  if (o.deadline < todayNairobi()) throw new DomainError("The quote deadline has passed.");
  if (!(await isEligible(partner, o))) throw new DomainError("Your company is not eligible for this opportunity.", "forbidden");
  const values = {
    priceCents: Math.round(input.priceKes * 100),
    scope: input.scope,
    exclusions: input.exclusions ?? null,
    durationDays: input.durationDays,
    staffing: input.staffing,
    method: input.method ?? null,
    validUntil: input.validUntil,
    status: "submitted",
    updatedAt: new Date(),
  };
  const [q] = await db
    .insert(schema.partnerQuotations)
    .values({ ...values, opportunityId: o.id, partnerId: partner.id })
    .onConflictDoUpdate({ target: [schema.partnerQuotations.opportunityId, schema.partnerQuotations.partnerId], set: values })
    .returning();
  await audit(user, "quotation_submit", "opportunity", o.id, { quotationId: q.id, priceCents: values.priceCents });
  return q;
}

export async function withdrawQuotation(user: Owner, oppId: string) {
  const partner = await partnerForUser(user.id);
  if (!partner) throw new DomainError("Register your company first.");
  const db = await getDb();
  const moved = await db
    .update(schema.partnerQuotations)
    .set({ status: "withdrawn", updatedAt: new Date() })
    .where(and(eq(schema.partnerQuotations.opportunityId, oppId), eq(schema.partnerQuotations.partnerId, partner.id), eq(schema.partnerQuotations.status, "submitted")))
    .returning();
  if (!moved.length) throw new DomainError("There is no open quotation to withdraw.");
  await audit(user, "quotation_withdraw", "opportunity", oppId);
}

/* ───────────── Award → work order → evidence → payout ───────────── */

export async function awardOpportunity(actor: Actor, oppId: string, quotationId: string) {
  const db = await getDb();
  const [o] = await db.select().from(schema.opportunities).where(eq(schema.opportunities.id, oppId));
  const [q] = await db.select().from(schema.partnerQuotations).where(and(eq(schema.partnerQuotations.id, quotationId), eq(schema.partnerQuotations.opportunityId, oppId)));
  if (!o || !q) throw new DomainError("Opportunity or quotation not found.", "not_found");
  if (!["open", "closed"].includes(o.status)) throw new DomainError("This opportunity has already been awarded or cancelled.");
  if (q.status !== "submitted") throw new DomainError("This quotation is no longer active.");
  const [partner] = await db.select().from(schema.partnerCompanies).where(eq(schema.partnerCompanies.id, q.partnerId));
  if (!partner || !(await isEligible(partner, { ...o, status: "open" }))) throw new DomainError("This partner is no longer eligible (check verification and badge expiry).");

  await db.insert(schema.awards).values({ opportunityId: o.id, quotationId: q.id, partnerId: q.partnerId, awardedBy: actor?.id ?? "system" });
  await db.update(schema.opportunities).set({ status: "awarded" }).where(eq(schema.opportunities.id, o.id));
  await recordStatus(actor, "opportunity", o.id, o.status, "awarded");
  await db.update(schema.partnerQuotations).set({ status: "awarded" }).where(eq(schema.partnerQuotations.id, q.id));
  const losers = await db
    .update(schema.partnerQuotations)
    .set({ status: "not_selected" })
    .where(and(eq(schema.partnerQuotations.opportunityId, o.id), ne(schema.partnerQuotations.id, q.id), eq(schema.partnerQuotations.status, "submitted")))
    .returning();
  const [wo] = await db
    .insert(schema.workOrders)
    .values({ ref: reference("WO"), opportunityId: o.id, bookingId: o.bookingId, partnerId: q.partnerId, scheduledDate: o.startDate })
    .returning();
  await recordStatus(actor, "work_order", wo.id, null, "scheduled");
  await notify({ userId: partner.ownerUserId, channel: "in_app", template: "opportunity_awarded", subject: `Awarded: ${o.ref}`, body: `AUVIRA CARE has awarded you ${o.ref}. Client details and the site address are now in your work order ${wo.ref}.` });
  if (losers.length) {
    const ps = await db.select().from(schema.partnerCompanies).where(inArray(schema.partnerCompanies.id, losers.map((l) => l.partnerId)));
    for (const p of ps) await notify({ userId: p.ownerUserId, channel: "in_app", template: "opportunity_not_selected", subject: `${o.ref}: not selected`, body: `Thank you for quoting on ${o.ref}. Another partner was selected this time.` });
  }
  return wo;
}

async function workOrderForPartner(user: Owner, woId: string) {
  const partner = await partnerForUser(user.id);
  const db = await getDb();
  const [wo] = await db.select().from(schema.workOrders).where(eq(schema.workOrders.id, woId));
  if (!wo || !partner || wo.partnerId !== partner.id) throw new DomainError("Work order not found.", "not_found");
  return { wo, partner };
}

async function moveWorkOrder(actor: Actor, wo: typeof schema.workOrders.$inferSelect, to: string, extra: Partial<typeof schema.workOrders.$inferInsert> = {}) {
  if (!WORK_ORDER_TRANSITIONS[wo.status]?.includes(to)) throw new DomainError(`A work order cannot move from ${wo.status.replace("_", " ")} to ${to.replace("_", " ")}.`);
  const db = await getDb();
  const moved = await db.update(schema.workOrders).set({ ...extra, status: to }).where(and(eq(schema.workOrders.id, wo.id), eq(schema.workOrders.status, wo.status))).returning();
  if (!moved.length) throw new DomainError("This work order changed. Refresh and try again.", "conflict");
  await recordStatus(actor, "work_order", wo.id, wo.status, to);
  return moved[0];
}

export async function checkIn(user: Owner, woId: string) {
  const { wo } = await workOrderForPartner(user, woId);
  return moveWorkOrder(user, wo, "in_progress", { checkInAt: new Date() });
}

export async function addEvidence(user: Owner, woId: string, kind: "before" | "after" | "disposal_receipt" | "other", file: File, note?: string) {
  const { wo } = await workOrderForPartner(user, woId);
  if (!["in_progress", "evidence_submitted", "issue"].includes(wo.status)) throw new DomainError("Check in before adding evidence.");
  const db = await getDb();
  const attachmentId = await saveUpload(file, { type: "evidence", id: wo.id }, user.id);
  const [e] = await db.insert(schema.completionEvidence).values({ workOrderId: wo.id, kind, attachmentId, note: note ?? null }).returning();
  await audit(user, "upload", "evidence", e.id, { kind });
  return e;
}

export async function submitCompletion(user: Owner, woId: string) {
  const { wo } = await workOrderForPartner(user, woId);
  const db = await getDb();
  const ev = await db.select().from(schema.completionEvidence).where(eq(schema.completionEvidence.workOrderId, wo.id));
  if (!ev.some((e) => e.kind === "after")) throw new DomainError("Add at least one 'after' photo before submitting.");
  const [o] = wo.opportunityId ? await db.select().from(schema.opportunities).where(eq(schema.opportunities.id, wo.opportunityId)) : [];
  if (o?.family === "debris-clearance" && !ev.some((e) => e.kind === "disposal_receipt")) throw new DomainError("Debris jobs need a licensed-site disposal receipt.");
  return moveWorkOrder(user, wo, "evidence_submitted", { checkOutAt: new Date() });
}

export async function reportIssue(actor: Actor, woId: string, issue: string) {
  const db = await getDb();
  const [wo] = await db.select().from(schema.workOrders).where(eq(schema.workOrders.id, woId));
  if (!wo) throw new DomainError("Work order not found.", "not_found");
  return moveWorkOrder(actor, wo, "issue", { issues: [wo.issues, issue].filter(Boolean).join("\n") });
}

/** Operations signs off → payout ledger entry (paid by finance, never automatic). */
export async function signOff(actor: Actor, woId: string) {
  const db = await getDb();
  const [wo] = await db.select().from(schema.workOrders).where(eq(schema.workOrders.id, woId));
  if (!wo) throw new DomainError("Work order not found.", "not_found");
  const done = await moveWorkOrder(actor, wo, "signed_off", { signedOffAt: new Date() });
  if (wo.partnerId && wo.opportunityId) {
    const [award] = await db.select().from(schema.awards).where(eq(schema.awards.opportunityId, wo.opportunityId));
    const [q] = award ? await db.select().from(schema.partnerQuotations).where(eq(schema.partnerQuotations.id, award.quotationId)) : [];
    if (q) {
      const rate = Number(process.env.COMMISSION_RATE ?? "0"); // {{COMMISSION_MODEL}}: 0 until decided
      const commission = Math.round(q.priceCents * (Number.isFinite(rate) ? rate : 0));
      await db
        .insert(schema.payouts)
        .values({ partnerId: wo.partnerId, workOrderId: wo.id, grossCents: q.priceCents, commissionCents: commission, netCents: q.priceCents - commission })
        .onConflictDoNothing();
    }
  }
  return done;
}

export async function setPayoutStatus(actor: Actor, payoutId: string, to: "approved" | "paid") {
  const db = await getDb();
  const [p] = await db.select().from(schema.payouts).where(eq(schema.payouts.id, payoutId));
  if (!p) throw new DomainError("Payout not found.", "not_found");
  const allowed: Record<string, string[]> = { pending: ["approved"], approved: ["paid"] };
  if (!allowed[p.status]?.includes(to)) throw new DomainError(`A payout cannot move from ${p.status} to ${to}.`);
  await db.update(schema.payouts).set({ status: to, paidAt: to === "paid" ? new Date() : null }).where(eq(schema.payouts.id, payoutId));
  await recordStatus(actor, "payout", payoutId, p.status, to);
}

export async function partnerDashboard(partnerId: string) {
  const db = await getDb();
  const [quotes, orders, payouts, docs, badges] = await Promise.all([
    db
      .select({ q: schema.partnerQuotations, o: schema.opportunities })
      .from(schema.partnerQuotations)
      .innerJoin(schema.opportunities, eq(schema.opportunities.id, schema.partnerQuotations.opportunityId))
      .where(eq(schema.partnerQuotations.partnerId, partnerId))
      .orderBy(desc(schema.partnerQuotations.updatedAt)),
    db.select().from(schema.workOrders).where(eq(schema.workOrders.partnerId, partnerId)).orderBy(desc(schema.workOrders.createdAt)),
    db.select().from(schema.payouts).where(eq(schema.payouts.partnerId, partnerId)).orderBy(desc(schema.payouts.createdAt)),
    db.select().from(schema.partnerDocuments).where(eq(schema.partnerDocuments.partnerId, partnerId)).orderBy(desc(schema.partnerDocuments.createdAt)),
    db.select().from(schema.partnerBadges).where(and(eq(schema.partnerBadges.partnerId, partnerId), isNull(schema.partnerBadges.revokedAt))),
  ]);
  return { quotes: quotes.map((r) => ({ ...r.q, opportunity: mask(r.o) })), orders, payouts, docs, badges };
}
