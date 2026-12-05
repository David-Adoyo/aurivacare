"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole, requireStaff } from "../auth/session";
import { clockIn, clockOut, createShift, recordHours, setShiftStatus, updateShift, type ShiftInput } from "../services/scheduling";
import type { ActionState } from "@/lib/action";
import { fail, str } from "./util";

const done = (message: string): ActionState => {
  revalidatePath("/admin/scheduler", "layout");
  revalidatePath("/admin/hours");
  revalidatePath("/admin");
  return { ok: true, message };
};

const shiftFrom = (fd: FormData): ShiftInput => ({
  employeeId: str(fd, "employeeId"),
  date: str(fd, "date"),
  start: str(fd, "start"),
  end: str(fd, "end"),
  area: str(fd, "area"),
  breakMinutes: Number(str(fd, "breakMinutes") || 0),
  notes: str(fd, "notes") || null,
});

export async function addShiftAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("scheduling", "write");
  try {
    await createShift(u, shiftFrom(fd));
  } catch (e) {
    return fail(e);
  }
  return done("Shift added. The employee has been notified.");
}

export async function updateShiftAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("scheduling", "write");
  try {
    await updateShift(u, str(fd, "id"), shiftFrom(fd));
  } catch (e) {
    return fail(e);
  }
  return done("Shift updated. The employee has been notified.");
}

export async function recordHoursAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("scheduling", "write");
  try {
    await recordHours(u, str(fd, "id"), { start: str(fd, "start"), end: str(fd, "end"), breakMinutes: Number(str(fd, "breakMinutes") || 0), notes: str(fd, "notes") || null });
  } catch (e) {
    return fail(e);
  }
  return done("Hours recorded.");
}

export async function shiftStatusAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("scheduling", "write");
  const status = str(fd, "status");
  if (status !== "cancelled" && status !== "no_show" && status !== "scheduled") return { ok: false, message: "Unknown status." };
  try {
    await setShiftStatus(u, str(fd, "id"), status);
  } catch (e) {
    return fail(e);
  }
  return done(status === "cancelled" ? "Shift cancelled." : status === "no_show" ? "Marked as no-show." : "Shift reopened.");
}

export async function clockAction(fd: FormData) {
  const u = await requireRole("employee", "/careers/app/shifts");
  const id = str(fd, "id");
  let msg = "in";
  try {
    if (str(fd, "do") === "out") {
      await clockOut(u, id);
      msg = "out";
    } else await clockIn(u, id);
  } catch (e) {
    const r = fail(e);
    redirect(`/careers/app/shifts?error=${encodeURIComponent(r?.message ?? "Could not update the shift.")}`);
  }
  revalidatePath("/careers/app/shifts");
  revalidatePath("/admin/scheduler", "layout");
  redirect(`/careers/app/shifts?clocked=${msg}`);
}
