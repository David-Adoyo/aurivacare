import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { audit, recordStatus, type Actor } from "../audit";
import { reference } from "../crypto";
import { notify, notifyUser } from "../notify";
import { grantRole } from "../auth/session";
import { saveUpload } from "../storage";
import { DomainError, nextNumber } from "./commerce";
import { nextStages, type ApplicationStage } from "@/lib/states";
import type { applicationSchema } from "@/lib/schemas";
import type { z } from "zod";

/**
 * Recruitment + ATS (Masterplan §12). Applicant data is visible only to the
 * applicant, recruitment staff and super admins. No vacancy is ever invented:
 * the careers page shows an honest "no openings" state when none are open.
 */

type Owner = { id: string; roles: string[] };
export const CV_MAX_BYTES = 5 * 1024 * 1024;

export async function openVacancies() {
  const db = await getDb();
  const rows = await db.select().from(schema.vacancies).where(eq(schema.vacancies.status, "open")).orderBy(desc(schema.vacancies.postedAt));
  const today = new Date().toISOString().slice(0, 10);
  return rows.filter((v) => !v.closesAt || v.closesAt >= today);
}

export async function vacancyBySlug(slug: string) {
  const db = await getDb();
  const [v] = await db.select().from(schema.vacancies).where(eq(schema.vacancies.slug, slug));
  return v ?? null;
}

export async function saveVacancy(actor: Actor, id: string | null, v: Omit<typeof schema.vacancies.$inferInsert, "id" | "createdAt">) {
  const db = await getDb();
  if (id) {
    const [prev] = await db.select().from(schema.vacancies).where(eq(schema.vacancies.id, id));
    if (!prev) throw new DomainError("Vacancy not found.", "not_found");
    const postedAt = v.status === "open" && !prev.postedAt ? new Date() : prev.postedAt;
    await db.update(schema.vacancies).set({ ...v, postedAt }).where(eq(schema.vacancies.id, id));
    await audit(actor, "update", "vacancy", id, { status: v.status });
    return id;
  }
  const [row] = await db.insert(schema.vacancies).values({ ...v, postedAt: v.status === "open" ? new Date() : null }).returning();
  await audit(actor, "create", "vacancy", row.id);
  return row.id;
}

export async function applyToVacancy(user: Owner, vacancyId: string, input: z.output<typeof applicationSchema>, cv?: File | null) {
  const db = await getDb();
  const [v] = await db.select().from(schema.vacancies).where(eq(schema.vacancies.id, vacancyId));
  if (!v || v.status !== "open") throw new DomainError("This vacancy is closed.");
  const [dupe] = await db.select().from(schema.jobApplications).where(and(eq(schema.jobApplications.vacancyId, vacancyId), eq(schema.jobApplications.userId, user.id)));
  if (dupe) throw new DomainError("You have already applied for this role. Track it in your applicant dashboard.", "duplicate");
  const [a] = await db
    .insert(schema.jobApplications)
    .values({
      ref: reference("APP"),
      vacancyId,
      userId: user.id,
      fullName: input.fullName,
      phone: input.phone,
      email: input.email ?? null,
      areas: input.areas,
      availability: input.availability,
      experienceYears: input.experienceYears,
      categories: input.categories,
      skills: input.skills,
      languages: input.languages,
      referencesText: input.referencesText ?? null,
      consentAt: new Date(),
    })
    .returning();
  if (cv && cv.size > 0) {
    const attId = await saveUpload(cv, { type: "application", id: a.id }, user.id, CV_MAX_BYTES);
    await db.update(schema.jobApplications).set({ cvAttachmentId: attId }).where(eq(schema.jobApplications.id, a.id));
  }
  await grantRole(user.id, "applicant");
  await recordStatus(user, "application", a.id, null, "new");
  await notifyUser({ id: user.id, phone: input.phone, email: input.email }, "application_received", `Application ${a.ref} received`, `Thank you for applying for ${v.title}. Your reference is ${a.ref}. Track progress in your applicant dashboard.`);
  return a;
}

export async function moveApplication(actor: Actor, appId: string, to: ApplicationStage, note?: string) {
  const db = await getDb();
  const [a] = await db.select().from(schema.jobApplications).where(eq(schema.jobApplications.id, appId));
  if (!a) throw new DomainError("Application not found.", "not_found");
  const from = a.stage as ApplicationStage;
  if (!nextStages(from).includes(to)) throw new DomainError(`An application cannot move from ${from} to ${to}.`);
  const moved = await db
    .update(schema.jobApplications)
    .set({ stage: to, updatedAt: new Date() })
    .where(and(eq(schema.jobApplications.id, appId), eq(schema.jobApplications.stage, from)))
    .returning();
  if (!moved.length) throw new DomainError("This application changed. Refresh and try again.", "conflict");
  await recordStatus(actor, "application", appId, from, to, note);
  const friendly: Partial<Record<ApplicationStage, string>> = {
    shortlisted: "Good news: you have been shortlisted.",
    interview: "We would like to interview you. Check your dashboard for the invitation.",
    offer: "We are pleased to make you an offer. Check your dashboard.",
    rejected: "Thank you for applying. We will not be taking your application further this time.",
  };
  if (friendly[to]) await notifyUser({ id: a.userId, phone: a.phone, email: a.email }, `application_${to}`, `Application ${a.ref}`, friendly[to]!);
  return moved[0];
}

export async function withdrawApplication(user: Owner, appId: string) {
  const db = await getDb();
  const [a] = await db.select().from(schema.jobApplications).where(and(eq(schema.jobApplications.id, appId), eq(schema.jobApplications.userId, user.id)));
  if (!a) throw new DomainError("Application not found.", "not_found");
  if (["rejected", "withdrawn", "active"].includes(a.stage)) throw new DomainError("This application is already closed.");
  await db.update(schema.jobApplications).set({ stage: "withdrawn", updatedAt: new Date() }).where(eq(schema.jobApplications.id, appId));
  await recordStatus(user, "application", appId, a.stage, "withdrawn");
}

export async function scheduleInterview(actor: Actor, appId: string, i: { scheduledAt: string; mode: string; location?: string }) {
  const db = await getDb();
  const [a] = await db.select().from(schema.jobApplications).where(eq(schema.jobApplications.id, appId));
  if (!a) throw new DomainError("Application not found.", "not_found");
  const [row] = await db.insert(schema.interviews).values({ applicationId: appId, scheduledAt: i.scheduledAt, mode: i.mode, location: i.location ?? null }).returning();
  await audit(actor, "create", "interview", row.id);
  if (a.stage !== "interview" && nextStages(a.stage as ApplicationStage).includes("interview")) await moveApplication(actor, appId, "interview");
  await notify({ userId: a.userId, channel: "in_app", template: "interview_invite", subject: "Interview invitation", body: `Interview on ${i.scheduledAt.replace("T", " at ")} (${i.mode.replace("_", " ")}${i.location ? `, ${i.location}` : ""}). Accept or ask to reschedule in your dashboard.` });
  return row;
}

export async function respondToInterview(user: Owner, interviewId: string, accept: boolean) {
  const db = await getDb();
  const [row] = await db
    .select({ i: schema.interviews, a: schema.jobApplications })
    .from(schema.interviews)
    .innerJoin(schema.jobApplications, eq(schema.jobApplications.id, schema.interviews.applicationId))
    .where(and(eq(schema.interviews.id, interviewId), eq(schema.jobApplications.userId, user.id)));
  if (!row) throw new DomainError("Interview not found.", "not_found");
  if (!["invited", "reschedule_requested"].includes(row.i.status)) throw new DomainError("This interview can no longer be changed online.");
  const to = accept ? "accepted" : "reschedule_requested";
  await db.update(schema.interviews).set({ status: to }).where(eq(schema.interviews.id, interviewId));
  await recordStatus(user, "interview", interviewId, row.i.status, to);
}

export async function scoreInterview(actor: Actor, interviewId: string, scorecard: Record<string, number>, notes?: string) {
  const db = await getDb();
  await db.update(schema.interviews).set({ status: "completed", scorecard, notes: notes ?? null }).where(eq(schema.interviews.id, interviewId));
  await audit(actor, "score", "interview", interviewId);
}

export async function trainingFor(userId: string) {
  const db = await getDb();
  const [modules, done] = await Promise.all([
    db.select().from(schema.trainingModules).orderBy(asc(schema.trainingModules.position)),
    db.select().from(schema.trainingCompletions).where(eq(schema.trainingCompletions.userId, userId)),
  ]);
  const ids = new Set(done.map((d) => d.moduleId));
  return modules.map((m) => ({ ...m, completed: ids.has(m.id) }));
}

export async function completeModule(user: Owner, moduleId: string) {
  const db = await getDb();
  await db.insert(schema.trainingCompletions).values({ userId: user.id, moduleId }).onConflictDoNothing();
}

/** Offer accepted → employee record + employee role. */
export async function hire(actor: Actor, appId: string, startDate?: string) {
  const db = await getDb();
  const [a] = await db.select().from(schema.jobApplications).where(eq(schema.jobApplications.id, appId));
  if (!a) throw new DomainError("Application not found.", "not_found");
  if (!["offer", "accepted"].includes(a.stage)) throw new DomainError("Make and record an offer before hiring.");
  if (a.stage === "offer") await moveApplication(actor, appId, "accepted");
  await moveApplication(actor, appId, "onboarding");
  const n = await nextNumber("employee");
  const [e] = await db
    .insert(schema.employees)
    .values({ userId: a.userId, applicationId: a.id, employeeNo: `AUV-E${String(n).padStart(4, "0")}`, startDate: startDate ?? null })
    .onConflictDoNothing()
    .returning();
  await grantRole(a.userId, "employee", actor?.id ?? null);
  return e;
}

export async function createShift(actor: Actor, s: { employeeId: string; date: string; start: string; end: string; area: string; bookingId?: string }) {
  if (s.end <= s.start) throw new DomainError("The shift must end after it starts.");
  const db = await getDb();
  const [row] = await db.insert(schema.shifts).values({ ...s, bookingId: s.bookingId ?? null }).returning();
  await audit(actor, "create", "shift", row.id);
  const [e] = await db.select().from(schema.employees).where(eq(schema.employees.id, s.employeeId));
  if (e) await notify({ userId: e.userId, channel: "in_app", template: "shift_new", subject: "New shift", body: `Shift on ${s.date}, ${s.start}–${s.end} in ${s.area}.` });
  return row;
}
