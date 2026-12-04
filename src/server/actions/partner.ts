"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "../auth/session";
import { addEvidence, checkIn, registerPartner, submitCompletion, submitQuotation, uploadPartnerDocument, withdrawQuotation } from "../services/partners";
import { formToObject, partnerSchema, quotationSchema } from "@/lib/schemas";
import type { ActionState } from "@/lib/action";
import { fail, file, str } from "./util";
import { verifiedUser } from "./customer";

export async function registerPartnerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const input = partnerSchema.parse(formToObject(fd, ["families", "areas"]));
    if (fd.get("terms") !== "on") return { ok: false, errors: { terms: "Accept the partner terms to continue." } };
    const u = await verifiedUser(fd, input.contactPhone, "partner", input.contactName);
    if ("state" in u) return u.state;
    await registerPartner(u, input);
  } catch (e) {
    return fail(e);
  }
  redirect("/partners/app?registered=1");
}

export async function uploadDocAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireRole("partner", "/partners/app");
  const f = file(fd, "file");
  if (!f) return { ok: false, errors: { file: "Choose a file (PDF, JPG, PNG or WebP, up to 8 MB)." } };
  try {
    await uploadPartnerDocument(u, str(fd, "docType"), f, str(fd, "expiresAt") || undefined);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/partners/app", "layout");
  return { ok: true, message: "Uploaded. Our partner team will review it." };
}

export async function quoteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireRole("partner", "/partners/app");
  const oppId = str(fd, "opportunityId");
  try {
    await submitQuotation(u, oppId, quotationSchema.parse(formToObject(fd)));
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/partners/app/opportunities/${oppId}`);
  return { ok: true, message: "Quotation saved. You can edit it until the deadline." };
}

export async function withdrawAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireRole("partner", "/partners/app");
  const oppId = str(fd, "opportunityId");
  try {
    await withdrawQuotation(u, oppId);
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/partners/app/opportunities/${oppId}`);
  return { ok: true, message: "Quotation withdrawn." };
}

export async function checkInAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireRole("partner", "/partners/app");
  try {
    await checkIn(u, str(fd, "workOrderId"));
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/partners/app/work-orders/${str(fd, "workOrderId")}`);
  return { ok: true, message: "Checked in. Add before and after photos as you work." };
}

export async function evidenceAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireRole("partner", "/partners/app");
  const f = file(fd, "file");
  if (!f) return { ok: false, errors: { file: "Choose a photo or PDF." } };
  const kind = (["before", "after", "disposal_receipt", "other"].includes(str(fd, "kind")) ? str(fd, "kind") : "other") as "before" | "after" | "disposal_receipt" | "other";
  try {
    await addEvidence(u, str(fd, "workOrderId"), kind, f, str(fd, "note") || undefined);
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/partners/app/work-orders/${str(fd, "workOrderId")}`);
  return { ok: true, message: "Evidence added." };
}

export async function completeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireRole("partner", "/partners/app");
  try {
    await submitCompletion(u, str(fd, "workOrderId"));
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/partners/app/work-orders/${str(fd, "workOrderId")}`);
  return { ok: true, message: "Submitted for sign-off. Operations will review your evidence." };
}
