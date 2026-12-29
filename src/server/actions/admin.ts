"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { audit } from "../audit";
import { hashPassword, verifyPassword } from "../crypto";
import { issueOtp, requireStaff, grantRole } from "../auth/session";
import { isStaffRole, ROLE_LABELS, STAFF_ROLES, SUPER_ADMIN_LIMIT, type Role } from "../auth/permissions";
import { DomainError, priceBooking, reconcilePayment, sendQuote, setQuoteRequestStatus, transitionBooking } from "../services/commerce";
import { awardOpportunity, publishOpportunity, reportIssue, reviewDocument, setOpportunityStatus, setPartnerStatus, setPayoutStatus, signOff } from "../services/partners";
import { createShift, hire, moveApplication, saveVacancy, scheduleInterview, scoreInterview } from "../services/recruitment";
import { BOOKING_STATUSES, type ApplicationStage, type BookingStatus } from "@/lib/states";
import { kesToCents, normalisePhone } from "@/lib/format";
import type { ActionState } from "@/lib/action";
import { fail, str } from "./util";
import { BUSINESS_TAG } from "../business";
import { BUSINESS_FIELDS, type TokenValue } from "@/config/business";
import { findService, families } from "@/config/services";
import { findLetterTemplate } from "@/content/letters";
import { billContractMonth, offerContract, scheduleVisits, setContractStatus } from "../services/contracts";
import { canUseLetters } from "../letters";
import { autoAssign, releaseShifts } from "../services/dispatch";
import { onBookingCompleted } from "../services/jobflow";
import { sendStaffEmail } from "../services/staff-email";

const ok = (message: string, path?: string): ActionState => {
  if (path) revalidatePath(path);
  return { ok: true, message };
};
const cents = (fd: FormData, k: string) => (str(fd, k) ? kesToCents(str(fd, k)) : null);

/* Official email */
export async function adminSendEmail(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("email", "write");
  try {
    const r = await sendStaffEmail(u, {
      from: str(fd, "from"), to: str(fd, "to"), cc: str(fd, "cc"), subject: str(fd, "subject"),
      body: typeof fd.get("body") === "string" ? (fd.get("body") as string) : "",
      files: fd.getAll("files").filter((f): f is File => f instanceof File),
    });
    return ok(r.status === "sent" ? "Email sent." : "Email logged, but not sent: email sending isn't switched on.", "/admin/email");
  } catch (e) {
    return fail(e);
  }
}

/* Bookings */
export async function adminPriceBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("bookings", "write");
  try {
    const price = cents(fd, "price");
    if (!price) return { ok: false, errors: { price: "Enter the price in KES." } };
    await priceBooking(u, str(fd, "id"), price, cents(fd, "deposit"));
  } catch (e) {
    return fail(e);
  }
  return ok("Price sent to the customer.", `/admin/bookings/${str(fd, "id")}`);
}

export async function adminMoveBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("bookings", "write");
  const to = str(fd, "to") as BookingStatus;
  if (!BOOKING_STATUSES.includes(to)) return { ok: false, message: "Unknown status." };
  try {
    await transitionBooking(u, str(fd, "id"), to, str(fd, "note") || undefined);
    if (to === "completed") await onBookingCompleted(str(fd, "id"));
    if (to === "cancelled" || to === "rescheduled") await releaseShifts(u, str(fd, "id"), to === "cancelled" ? "Booking cancelled" : "Booking being rescheduled");
  } catch (e) {
    return fail(e);
  }
  return ok(`Moved to ${to.replace("_", " ")}.`, `/admin/bookings/${str(fd, "id")}`);
}

/** Runs the automatic scheduler for one booking on demand (e.g. after adding cleaners or a date). */
export async function adminAutoAssign(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("scheduling", "write");
  const id = str(fd, "id");
  let r;
  try {
    r = await autoAssign(u, id);
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/admin/bookings/${id}`);
  if (r.outcome === "assigned") return { ok: true, message: r.partial ? `Assigned ${r.employeeIds.length} cleaner(s); the job needs more. Add the rest in the scheduler.` : `Assigned ${r.employeeIds.length} cleaner(s). They and the customer have been told.` };
  return { ok: false, message: r.reason };
}

/** Support sees masked contact data; revealing it is a logged action. */
export async function revealContact(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("customer_contact", "reveal");
  const db = await getDb();
  const [b] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, str(fd, "id")));
  if (!b) return { ok: false, message: "Not found." };
  await audit(u, "reveal_contact", "booking", b.id, { reason: str(fd, "reason") || null });
  return { ok: true, message: `${b.contactName} · ${b.contactPhone}${b.contactEmail ? ` · ${b.contactEmail}` : ""} · ${b.address}` };
}

/* Quotes */
export async function adminSendQuote(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("quotes", "write");
  const desc = fd.getAll("line_desc").map(String), qty = fd.getAll("line_qty").map(String), unit = fd.getAll("line_unit").map(String), price = fd.getAll("line_price").map(String);
  const lines = desc.map((d, i) => ({ description: d.trim().slice(0, 300), quantity: Number((qty[i] ?? "1").replace(/[^\d.]/g, "") || 0), unit: (unit[i] ?? "").trim().slice(0, 30), unitCents: price[i] ? kesToCents(price[i]) : -1 }));
  if (!lines.length || lines.some((l) => !l.description || l.quantity <= 0 || l.unitCents < 0)) return { ok: false, message: "Every line needs a description, a quantity and a unit price." };
  if (str(fd, "scope").length < 5) return { ok: false, errors: { scope: "Describe the scope." } };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str(fd, "validUntil"))) return { ok: false, errors: { validUntil: "Choose a date." } };
  try {
    await sendQuote(u, str(fd, "id"), {
      lines,
      depositCents: cents(fd, "deposit"),
      scope: str(fd, "scope"),
      exclusions: str(fd, "exclusions") || undefined,
      paymentTerms: str(fd, "paymentTerms") || null,
      notes: str(fd, "notes") || null,
      validUntil: str(fd, "validUntil"),
    });
  } catch (e) {
    return fail(e);
  }
  return ok("Quotation sent to the customer.", `/admin/quotes/${str(fd, "id")}`);
}

export async function adminQuoteStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("quotes", "write");
  const to = str(fd, "to");
  if (!["under_review", "cancelled"].includes(to)) return { ok: false, message: "Not allowed." };
  try {
    await setQuoteRequestStatus(u, str(fd, "id"), to);
  } catch (e) {
    return fail(e);
  }
  return ok("Updated.", `/admin/quotes/${str(fd, "id")}`);
}

/* Opportunities */
export async function adminPublishOpportunity(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("opportunities", "write");
  const errors: Record<string, string> = {};
  for (const [k, m] of [["serviceSlug", "Choose a service."], ["area", "Enter the area."], ["clientType", "Describe the client type."], ["summary", "Write an anonymised brief."], ["deadline", "Set a quote deadline."]] as const)
    if (!str(fd, k)) errors[k] = m;
  if (Object.keys(errors).length) return { ok: false, errors };
  let id: string;
  try {
    const o = await publishOpportunity(u, {
      quoteRequestId: str(fd, "quoteRequestId") || undefined,
      bookingId: str(fd, "bookingId") || undefined,
      serviceSlug: str(fd, "serviceSlug"),
      area: str(fd, "area"),
      clientType: str(fd, "clientType"),
      size: str(fd, "size") || undefined,
      budgetCents: cents(fd, "budget"),
      budgetShared: fd.get("budgetShared") === "on",
      deadline: str(fd, "deadline"),
      startDate: str(fd, "startDate") || undefined,
      requiredBadges: fd.getAll("requiredBadges").map(String),
      summary: str(fd, "summary"),
    });
    id = o.id;
  } catch (e) {
    return fail(e);
  }
  redirect(`/admin/opportunities/${id}`);
}

export async function adminOpportunityStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("opportunities", "write");
  try {
    await setOpportunityStatus(u, str(fd, "id"), str(fd, "to"));
  } catch (e) {
    return fail(e);
  }
  return ok("Updated.", `/admin/opportunities/${str(fd, "id")}`);
}

export async function adminAward(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("opportunities", "approve");
  try {
    await awardOpportunity(u, str(fd, "id"), str(fd, "quotationId"));
  } catch (e) {
    return fail(e);
  }
  return ok("Awarded. The partner now sees client details in their work order.", `/admin/opportunities/${str(fd, "id")}`);
}

/* Work orders */
export async function adminSignOff(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("work_orders", "write");
  try {
    await signOff(u, str(fd, "id"));
  } catch (e) {
    return fail(e);
  }
  return ok("Signed off. A payout entry is ready for finance.", `/admin/work-orders/${str(fd, "id")}`);
}
export async function adminIssue(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("work_orders", "write");
  if (str(fd, "issue").length < 5) return { ok: false, errors: { issue: "Describe the issue." } };
  try {
    await reportIssue(u, str(fd, "id"), str(fd, "issue"));
  } catch (e) {
    return fail(e);
  }
  return ok("Issue recorded and the partner notified.", `/admin/work-orders/${str(fd, "id")}`);
}

/* Partners */
export async function adminReviewDoc(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("partners", "approve");
  const d = str(fd, "decision") as "approved" | "rejected" | "more_info";
  if (!["approved", "rejected", "more_info"].includes(d)) return { ok: false, message: "Choose a decision." };
  try {
    await reviewDocument(u, str(fd, "docId"), d, str(fd, "note") || undefined);
  } catch (e) {
    return fail(e);
  }
  return ok("Document reviewed.", `/admin/partners/${str(fd, "partnerId")}`);
}
export async function adminPartnerStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("partners", "approve");
  const to = str(fd, "to") as "under_review" | "verified" | "rejected" | "suspended";
  try {
    await setPartnerStatus(u, str(fd, "id"), to, str(fd, "note") || undefined);
  } catch (e) {
    return fail(e);
  }
  return ok(`Partner ${to.replace("_", " ")}.`, `/admin/partners/${str(fd, "id")}`);
}
export async function adminRevokeBadge(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("partners", "approve");
  const db = await getDb();
  await db.update(schema.partnerBadges).set({ revokedAt: new Date() }).where(eq(schema.partnerBadges.id, str(fd, "badgeId")));
  await audit(u, "revoke_badge", "partner", str(fd, "partnerId"), { badgeId: str(fd, "badgeId") });
  return ok("Badge revoked.", `/admin/partners/${str(fd, "partnerId")}`);
}

/* Finance */
export async function adminReconcile(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireStaff("payments", "write");
  const p = await reconcilePayment(str(fd, "id"));
  return ok(`Status: ${p?.status ?? "unknown"}.`, "/admin/payments");
}
export async function adminPayout(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("payouts", "approve");
  try {
    await setPayoutStatus(u, str(fd, "id"), str(fd, "to") as "approved" | "paid");
  } catch (e) {
    return fail(e);
  }
  return ok("Payout updated.", "/admin/payouts");
}
export async function adminRefund(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("payments", "approve");
  const amount = cents(fd, "amount");
  if (!amount || str(fd, "reason").length < 3) return { ok: false, message: "Enter an amount and a reason." };
  const db = await getDb();
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.id, str(fd, "id")));
  if (!p || p.status !== "paid" || amount > p.amountCents) return { ok: false, message: "Refunds must be for a paid payment and no more than its amount." };
  await db.insert(schema.refunds).values({ paymentId: p.id, amountCents: amount, reason: str(fd, "reason"), byUserId: u.id });
  await audit(u, "refund_requested", "payment", p.id, { amount });
  return ok("Refund recorded for processing through M-Pesa B2C or manually.", "/admin/payments");
}

/* Recruitment */
export async function adminMoveApplication(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("recruitment", "write");
  try {
    if (str(fd, "to") === "hire") await hire(u, str(fd, "id"), str(fd, "startDate") || undefined);
    else await moveApplication(u, str(fd, "id"), str(fd, "to") as ApplicationStage, str(fd, "note") || undefined);
  } catch (e) {
    return fail(e);
  }
  return ok("Application updated.", `/admin/recruitment/${str(fd, "id")}`);
}
export async function adminInterview(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("recruitment", "write");
  if (!str(fd, "scheduledAt")) return { ok: false, errors: { scheduledAt: "Choose a date and time." } };
  try {
    await scheduleInterview(u, str(fd, "id"), { scheduledAt: str(fd, "scheduledAt"), mode: str(fd, "mode") || "in_person", location: str(fd, "location") || undefined });
  } catch (e) {
    return fail(e);
  }
  return ok("Interview invitation sent.", `/admin/recruitment/${str(fd, "id")}`);
}
export async function adminScore(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("recruitment", "write");
  const card: Record<string, number> = {};
  for (const k of ["reliability", "attention_to_detail", "communication", "practical_skill"]) {
    const n = Number(str(fd, k));
    if (n >= 1 && n <= 5) card[k] = n;
  }
  await scoreInterview(u, str(fd, "interviewId"), card, str(fd, "notes") || undefined);
  return ok("Scorecard saved.", `/admin/recruitment/${str(fd, "id")}`);
}
export async function adminSaveVacancy(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("vacancies", "write");
  const title = str(fd, "title");
  const errors: Record<string, string> = {};
  if (title.length < 4) errors.title = "Enter a job title.";
  if (str(fd, "summary").length < 20) errors.summary = "Write a short summary (20+ characters).";
  if (!str(fd, "responsibilities")) errors.responsibilities = "List responsibilities.";
  if (!str(fd, "requirements")) errors.requirements = "List requirements.";
  if (Object.keys(errors).length) return { ok: false, errors };
  const slug = str(fd, "slug") || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  try {
    await saveVacancy(u, str(fd, "id") || null, {
      slug,
      title,
      employmentType: ["FULL_TIME", "PART_TIME", "TEMPORARY"].includes(str(fd, "employmentType")) ? str(fd, "employmentType") : "FULL_TIME",
      areas: fd.getAll("areas").map(String),
      summary: str(fd, "summary"),
      responsibilities: str(fd, "responsibilities"),
      requirements: str(fd, "requirements"),
      requiresReferences: fd.get("requiresReferences") === "on",
      payText: str(fd, "payText") || null,
      status: ["draft", "open", "closed"].includes(str(fd, "status")) ? str(fd, "status") : "draft",
      closesAt: str(fd, "closesAt") || null,
    });
  } catch (e) {
    if (String(e).includes("unique")) return { ok: false, errors: { slug: "That URL is already used by another vacancy." } };
    return fail(e);
  }
  revalidatePath("/careers/vacancies");
  return ok("Vacancy saved.", "/admin/vacancies");
}
export async function adminSaveModule(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("training", "write");
  if (str(fd, "title").length < 3 || str(fd, "body").length < 20) return { ok: false, message: "Add a title and module content." };
  const db = await getDb();
  await db.insert(schema.trainingModules).values({ title: str(fd, "title"), summary: str(fd, "summary") || str(fd, "title"), body: str(fd, "body"), position: Number(str(fd, "position")) || 99 });
  await audit(u, "create", "training_module", null);
  return ok("Module added.", "/admin/training");
}
export async function adminShift(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("recruitment", "write");
  try {
    await createShift(u, { employeeId: str(fd, "employeeId"), date: str(fd, "date"), start: str(fd, "start"), end: str(fd, "end"), area: str(fd, "area"), breakMinutes: Number(str(fd, "breakMinutes") || 0) });
  } catch (e) {
    return fail(e);
  }
  return ok("Shift created.", "/admin/recruitment");
}

/* Customers */
export async function adminReview(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("reviews", "write");
  const to = str(fd, "to");
  if (!["published", "hidden"].includes(to)) return { ok: false };
  const db = await getDb();
  await db.update(schema.reviews).set({ status: to }).where(eq(schema.reviews.id, str(fd, "id")));
  await audit(u, "moderate", "review", str(fd, "id"), { to });
  return ok("Review updated.", "/admin/reviews");
}
export async function adminComplaint(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("complaints", "write");
  const db = await getDb();
  await db.update(schema.complaints).set({ status: str(fd, "status") || "investigating", resolution: str(fd, "resolution") || null }).where(eq(schema.complaints.id, str(fd, "id")));
  await audit(u, "update", "complaint", str(fd, "id"), { status: str(fd, "status") });
  return ok("Complaint updated.", "/admin/complaints");
}
export async function adminMessage(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("support", "write");
  const db = await getDb();
  await db.update(schema.contactMessages).set({ status: str(fd, "status"), assignedTo: u.id }).where(eq(schema.contactMessages.id, str(fd, "id")));
  return ok("Updated.", "/admin/support");
}

/* System */
/** Letter wording (Admin → Letters). Saved wording replaces the default template. */
export async function adminLetterTemplate(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("letters", "write");
  const key = str(fd, "key");
  const t = findLetterTemplate(key);
  if (!t) return { ok: false, message: "Template not found." };
  if (!canUseLetters(u.roles, t.context, "write")) return { ok: false, message: "Your role cannot edit this template." };
  const db = await getDb();
  if (fd.get("reset") === "1") {
    await db.delete(schema.letterTemplates).where(eq(schema.letterTemplates.key, key));
    await audit(u, "update", "letter_template", key, { reset: true });
    return ok("Template reset to the original wording.", `/admin/letters/${key}`);
  }
  const subject = str(fd, "subject").slice(0, 200);
  const body = String(fd.get("body") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 8000);
  if (subject.length < 3) return { ok: false, errors: { subject: "Enter a subject line." } };
  if (body.length < 20) return { ok: false, errors: { body: "The letter is too short." } };
  const row = { subject, body, updatedBy: u.id, updatedAt: new Date() };
  await db.insert(schema.letterTemplates).values({ key, ...row }).onConflictDoUpdate({ target: schema.letterTemplates.key, set: row });
  await audit(u, "update", "letter_template", key);
  return ok("Template saved. New letters use this wording.", `/admin/letters/${key}`);
}

/** Any staff member changes their own password. */
export async function adminChangePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff();
  const current = String(fd.get("current") ?? ""), next = String(fd.get("next") ?? ""), confirm = String(fd.get("confirm") ?? "");
  const db = await getDb();
  const [row] = await db.select({ hash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.id, u.id));
  if (!verifyPassword(current, row?.hash ?? null)) return { ok: false, errors: { current: "That is not your current password." } };
  if (next.length < 12) return { ok: false, errors: { next: "Use at least 12 characters." } };
  if (next === current) return { ok: false, errors: { next: "Choose a password you have not used here." } };
  if (next !== confirm) return { ok: false, errors: { confirm: "The two new passwords do not match." } };
  await db.update(schema.users).set({ passwordHash: hashPassword(next), failedLogins: 0 }).where(eq(schema.users.id, u.id));
  await audit(u, "update", "user_password", u.id);
  return { ok: true, message: "Password changed. Use the new one next time you sign in." };
}

/** Business details (Admin → Settings). Saved values override the code defaults site-wide. */
export async function adminBusiness(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("settings", "write");
  const errors: Record<string, string> = {};
  const values: [string, TokenValue][] = [];
  for (const f of BUSINESS_FIELDS.flatMap((g) => g.fields)) {
    const raw = str(fd, f.key);
    let v: TokenValue = raw ? raw.slice(0, f.kind === "textarea" ? 2000 : 200) : null;
    if (f.kind === "families") {
      // The form ticks the families and services that are ON; store the ones switched OFF.
      const on = new Set(fd.getAll(f.key).map(String));
      v = families.flatMap((fam) => [fam.slug, ...fam.services.map((s) => s.slug)]).filter((slug) => !on.has(slug));
    } else if (f.kind === "services") {
      v = fd.getAll(f.key).map(String).filter((slug) => {
        const s = findService(slug)?.service;
        return !!s && !s.quoteOnly && !s.regulated;
      });
    } else if (f.kind === "select") {
      if (!f.options?.some((o) => o.value === raw)) errors[f.key] = "Choose one of the options.";
    } else if (f.key === "ETIMS_BRANCH_ID" && raw && !/^\d{2}$/.test(raw)) {
      errors[f.key] = "Enter the two-digit branch ID, e.g. 00.";
    } else if (f.key === "ETIMS_ITEM_CLASS" && raw && !/^\d{6,10}$/.test(raw)) {
      errors[f.key] = "Enter the numeric code from KRA's item classification list.";
    } else if (f.kind === "number" && raw && f.key === "COMMISSION_PERCENT") {
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 0 || n > 50) errors[f.key] = "Enter a whole percentage from 0 to 50.";
      else v = n;
    } else if (f.kind === "number" && raw && f.key === "DEPOSIT_PERCENT") {
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 0 || n > 100) errors[f.key] = "Enter a whole percentage from 0 to 100.";
      else v = n;
    } else if (f.kind === "number" && raw) {
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 0 || n > (f.key === "QUOTE_VALID_DAYS" || f.key === "CONTRACT_NOTICE_DAYS" ? 365 : 60)) errors[f.key] = `Enter a whole number of days (0–${f.key === "QUOTE_VALID_DAYS" || f.key === "CONTRACT_NOTICE_DAYS" ? 365 : 60}).`;
      else v = n;
    } else if (f.key === "KRA_PIN" && raw && !/^[AP]\d{9}[A-Z]$/i.test(raw)) {
      errors[f.key] = "Enter the KRA PIN as on your certificate, e.g. P051234567X.";
    } else if (f.key === "KRA_PIN" && raw) {
      v = raw.trim().toUpperCase();
    } else if ((f.key === "PHONE" || f.key === "WHATSAPP") && raw && !/^\+?[\d\s()-]{9,20}$/.test(raw)) {
      errors[f.key] = "Enter the number with its country code, e.g. +254 712 345 678.";
    } else if ((f.key === "SUPPORT_EMAIL" || f.key === "INFO_EMAIL") && raw && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      errors[f.key] = "Enter a valid email address.";
    }
    values.push([f.key, v]);
  }
  if (Object.keys(errors).length) return { ok: false, errors, message: "Check the highlighted fields." };
  const db = await getDb();
  for (const [key, value] of values) {
    const row = { value, updatedBy: u.id, updatedAt: new Date() };
    await db.insert(schema.businessSettings).values({ key, ...row }).onConflictDoUpdate({ target: schema.businessSettings.key, set: row });
  }
  await audit(u, "update", "business_settings", null, Object.fromEntries(values));
  updateTag(BUSINESS_TAG);
  return ok("Business details saved. The website is updated.", "/admin/settings");
}
export async function adminArea(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("settings", "write");
  const db = await getDb();
  if (str(fd, "toggle")) {
    const [a] = await db.select().from(schema.serviceAreas).where(eq(schema.serviceAreas.id, str(fd, "toggle")));
    if (a) await db.update(schema.serviceAreas).set({ active: !a.active }).where(eq(schema.serviceAreas.id, a.id));
  } else {
    if (str(fd, "name").length < 2) return { ok: false, errors: { name: "Enter an area name." } };
    await db.insert(schema.serviceAreas).values({ name: str(fd, "name") }).onConflictDoNothing();
  }
  await audit(u, "update", "service_area", null);
  updateTag(BUSINESS_TAG);
  return ok("Coverage updated.", "/admin/settings");
}
export async function adminSeo(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("seo", "write");
  const path = str(fd, "path");
  if (!path.startsWith("/")) return { ok: false, errors: { path: "Paths start with /." } };
  const db = await getDb();
  const v = { title: str(fd, "title") || null, description: str(fd, "description") || null, noindex: fd.get("noindex") === "on", updatedAt: new Date() };
  await db.insert(schema.seoMetadata).values({ path, ...v }).onConflictDoUpdate({ target: schema.seoMetadata.path, set: v });
  await audit(u, "update", "seo", path);
  return ok("SEO override saved.", "/admin/seo");
}
export async function adminRedirect(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("seo", "write");
  const db = await getDb();
  if (str(fd, "delete")) {
    await db.delete(schema.redirects).where(eq(schema.redirects.from, str(fd, "delete")));
    return ok("Redirect removed.", "/admin/seo");
  }
  const from = str(fd, "from");
  const to = str(fd, "to");
  if (!from.startsWith("/") || !(to.startsWith("/") || to.startsWith("https://"))) return { ok: false, message: "Use paths starting with / (or a full https:// URL as the target)." };
  if (from === to) return { ok: false, message: "A redirect cannot point to itself." };
  await db.insert(schema.redirects).values({ from, to, code: str(fd, "code") === "302" ? 302 : 301 }).onConflictDoUpdate({ target: schema.redirects.from, set: { to } });
  await audit(u, "create", "redirect", from, { to });
  return ok("Redirect saved.", "/admin/seo");
}
export async function adminFlag(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("flags", "write");
  const db = await getDb();
  const [f] = await db.select().from(schema.featureFlags).where(eq(schema.featureFlags.key, str(fd, "key")));
  if (!f) return { ok: false };
  await db.update(schema.featureFlags).set({ enabled: !f.enabled }).where(eq(schema.featureFlags.key, f.key));
  await audit(u, "toggle", "feature_flag", f.key, { enabled: !f.enabled });
  return ok(`${f.key} ${f.enabled ? "disabled" : "enabled"}.`, "/admin/flags");
}
export async function adminCreateStaff(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("users", "write");
  const email = str(fd, "email").toLowerCase();
  const role = str(fd, "role") as Role;
  const pw = str(fd, "password");
  const errors: Record<string, string> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a work email.";
  if (!isStaffRole(role)) errors.role = "Choose a role.";
  if (pw.length < 12) errors.password = "Use at least 12 characters.";
  if (Object.keys(errors).length) return { ok: false, errors };
  const db = await getDb();
  let [existing] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (role === "super_admin") {
    const holders = await db.select({ userId: schema.userRoles.userId }).from(schema.userRoles).where(eq(schema.userRoles.role, "super_admin"));
    if (holders.filter((h) => h.userId !== existing?.id).length >= SUPER_ADMIN_LIMIT)
      return { ok: false, errors: { role: `There are already ${SUPER_ADMIN_LIMIT} super administrators, the maximum. Remove one first, or choose another role.` } };
  }
  if (!existing) [existing] = await db.insert(schema.users).values({ email, name: str(fd, "name") || null, passwordHash: hashPassword(pw) }).returning();
  else await db.update(schema.users).set({ passwordHash: hashPassword(pw) }).where(eq(schema.users.id, existing.id));
  try {
    await grantRole(existing.id, role, u.id);
  } catch (e) {
    if (`${(e as Error)?.message} ${((e as { cause?: Error })?.cause)?.message}`.includes("super_admin_limit")) return { ok: false, errors: { role: `There are already ${SUPER_ADMIN_LIMIT} super administrators, the maximum.` } };
    throw e;
  }
  await audit(u, "grant_role", "user", existing.id, { role });
  return ok(`${email} now has the ${ROLE_LABELS[role]} role. They sign in with the password and a second-step code.`, "/admin/users");
}
export async function adminRevokeRole(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("users", "write");
  const userId = str(fd, "userId");
  const role = str(fd, "role");
  if (userId === u.id && role === "super_admin") return { ok: false, message: "You cannot remove your own super admin role." };
  if (!STAFF_ROLES.includes(role as (typeof STAFF_ROLES)[number])) return { ok: false };
  const db = await getDb();
  await db.delete(schema.userRoles).where(and(eq(schema.userRoles.userId, userId), eq(schema.userRoles.role, role)));
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId)); // force re-login
  await audit(u, "revoke_role", "user", userId, { role });
  revalidatePath(`/admin/users/${userId}`);
  return ok("Role removed and sessions ended.", "/admin/users");
}
export async function adminGrantRole(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("users", "write");
  const userId = str(fd, "userId");
  const role = str(fd, "role");
  if (!isStaffRole(role)) return { ok: false, errors: { role: "Choose a staff role." } };
  const db = await getDb();
  const [target] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!target) return { ok: false, message: "Account not found." };
  if (!target.passwordHash) return { ok: false, message: "This account has no staff password. Create it as a staff account from Accounts → Staff instead." };
  if (role === "super_admin") {
    const holders = await db.select({ userId: schema.userRoles.userId }).from(schema.userRoles).where(eq(schema.userRoles.role, "super_admin"));
    if (holders.filter((h) => h.userId !== userId).length >= SUPER_ADMIN_LIMIT) return { ok: false, errors: { role: `There are already ${SUPER_ADMIN_LIMIT} super administrators, the maximum.` } };
  }
  try {
    await grantRole(userId, role, u.id);
  } catch (e) {
    if (`${(e as Error)?.message} ${((e as { cause?: Error })?.cause)?.message}`.includes("super_admin_limit")) return { ok: false, errors: { role: `There are already ${SUPER_ADMIN_LIMIT} super administrators, the maximum.` } };
    throw e;
  }
  await audit(u, "grant_role", "user", userId, { role });
  revalidatePath("/admin/users");
  return ok(`${ROLE_LABELS[role]} role added.`, `/admin/users/${userId}`);
}
/** A super admin (or anyone who manages accounts) emails a staff member a password reset code. */
export async function adminSendPasswordReset(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("users", "write");
  const userId = str(fd, "userId");
  const db = await getDb();
  const [target] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!target?.email || !target.passwordHash) return { ok: false, message: "Only staff accounts with a work email have a password." };
  const r = await issueOtp(target.email, "staff_reset");
  if (!r.ok) return { ok: false, message: r.error };
  await audit(u, "password_reset_sent", "user", userId);
  return { ok: true, message: `Reset code emailed to ${target.email}. They open the staff sign-in page, choose "Forgot password?" and enter it within 10 minutes.${r.sandboxCode ? ` (Sandbox code: ${r.sandboxCode})` : ""}` };
}
/** Moves a code-sign-in account to a new phone number or email (lost or changed phone). */
export async function adminChangeSignIn(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("users", "write");
  const userId = str(fd, "userId");
  const db = await getDb();
  const [a] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!a) return { ok: false, message: "Account not found." };
  if (a.passwordHash) return { ok: false, message: "Staff accounts keep their work email. Use the password reset instead." };
  const rawPhone = str(fd, "phone"), rawEmail = str(fd, "email").toLowerCase();
  const phone = rawPhone ? normalisePhone(rawPhone) : null;
  const email = rawEmail || null;
  const errors: Record<string, string> = {};
  if (rawPhone && !phone) errors.phone = "Enter a Kenyan mobile number, e.g. 0712 345 678.";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  if (!phone && !email) errors.phone = "The account needs a phone number or an email to sign in with.";
  if (!errors.phone && phone && phone !== a.phone) {
    const [other] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.phone, phone));
    if (other) errors.phone = "Another account already uses this number.";
  }
  if (!errors.email && email && email !== a.email) {
    const [other] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
    if (other) errors.email = "Another account already uses this email.";
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  if (phone === a.phone && email === a.email) return { ok: false, message: "Nothing changed." };
  await db.update(schema.users).set({ phone, email }).where(eq(schema.users.id, userId));
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
  await audit(u, "change_sign_in", "user", userId, { phoneChanged: phone !== a.phone, emailChanged: email !== a.email });
  revalidatePath(`/admin/users/${userId}`);
  return { ok: true, message: "Sign-in details updated. They now sign in with a code sent to the new details; old sessions were ended." };
}
export async function adminEndSessions(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("users", "write");
  const userId = str(fd, "userId");
  if (userId === u.id) return { ok: false, message: "Use Sign out to end your own session." };
  const db = await getDb();
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
  await audit(u, "end_sessions", "user", userId);
  return ok("Signed out on every device.", `/admin/users/${userId}`);
}

void DomainError;

/* Contracts */
export async function adminOfferContract(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("contracts", "write");
  const id = str(fd, "contractId");
  const errors: Record<string, string> = {};
  const visitCents = cents(fd, "visitPrice");
  if (!visitCents || visitCents <= 0) errors.visitPrice = "Enter the price per visit in KES.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str(fd, "startDate"))) errors.startDate = "Choose a start date.";
  if (str(fd, "scope").length < 10) errors.scope = "Describe what each visit includes.";
  if (Object.keys(errors).length) return { ok: false, errors };
  try {
    await offerContract(u, id, {
      visitCents: visitCents!,
      frequency: str(fd, "frequency"),
      visitDays: fd.getAll("visitDays").map(String),
      timeWindow: str(fd, "timeWindow") || undefined,
      termMonths: Number(str(fd, "termMonths")),
      startDate: str(fd, "startDate"),
      scope: str(fd, "scope"),
      extraTerms: str(fd, "extraTerms") || undefined,
    });
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin/contracts");
  return ok("Contract sent to the customer to review and accept.", `/admin/contracts/${id}`);
}
export async function adminContractStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("contracts", "write");
  const id = str(fd, "contractId");
  try {
    await setContractStatus(u, id, str(fd, "to"), str(fd, "reason") || undefined);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin/contracts");
  return ok("Contract updated.", `/admin/contracts/${id}`);
}
export async function adminContractVisits(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("contracts", "write");
  const id = str(fd, "contractId");
  try {
    const r = await scheduleVisits(u, id, str(fd, "from"), Number(str(fd, "weeks")));
    return ok(`${r.created} visit${r.created === 1 ? "" : "s"} scheduled${r.skipped ? ` (${r.skipped} already existed)` : ""}.`, `/admin/contracts/${id}`);
  } catch (e) {
    return fail(e);
  }
}
export async function adminContractBill(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("invoices", "write");
  const id = str(fd, "contractId");
  try {
    const inv = await billContractMonth(u, id, str(fd, "month"));
    return ok(`Invoice ${inv.number} issued and sent to the customer.`, `/admin/contracts/${id}`);
  } catch (e) {
    return fail(e);
  }
}
