"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "../auth/session";
import { applyToVacancy, completeModule, respondToInterview, withdrawApplication } from "../services/recruitment";
import { applicationSchema, formToObject } from "@/lib/schemas";
import type { ActionState } from "@/lib/action";
import { fail, file, str } from "./util";
import { verifiedUser } from "./customer";

export async function applyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const input = applicationSchema.parse(formToObject(fd, ["areas", "availability", "categories", "skills", "languages"]));
    const u = await verifiedUser(fd, input.phone, "applicant", input.fullName);
    if ("state" in u) return u.state;
    await applyToVacancy(u, str(fd, "vacancyId"), input, file(fd, "cv"));
  } catch (e) {
    return fail(e);
  }
  redirect("/careers/app?applied=1");
}

export async function interviewAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireRole("applicant", "/careers/app");
  try {
    await respondToInterview(u, str(fd, "interviewId"), str(fd, "decision") === "accept");
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/careers/app");
  return { ok: true, message: str(fd, "decision") === "accept" ? "Interview accepted. See you then." : "Reschedule requested. The recruitment team will offer a new time." };
}

export async function withdrawApplicationAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireRole("applicant", "/careers/app");
  try {
    await withdrawApplication(u, str(fd, "applicationId"));
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/careers/app");
  return { ok: true, message: "Application withdrawn." };
}

export async function completeModuleAction(fd: FormData) {
  const u = await requireRole("applicant", "/careers/app");
  await completeModule(u, str(fd, "moduleId"));
  revalidatePath("/careers/app", "layout");
  redirect("/careers/app#training");
}
