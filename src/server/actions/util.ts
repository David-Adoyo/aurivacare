import "server-only";
import { z } from "zod";
import { DomainError } from "../services/commerce";
import { ForbiddenError } from "../auth/session";
import { UploadError } from "../storage";
import { fieldErrors } from "@/lib/schemas";
import type { ActionState } from "@/lib/action";

/** Map known errors to a friendly ActionState; rethrow redirects/unknowns. */
export function fail(e: unknown): ActionState {
  if (e instanceof z.ZodError) return { ok: false, errors: fieldErrors(e), message: "Please check the highlighted fields." };
  if (e instanceof DomainError || e instanceof UploadError) return { ok: false, message: e.message };
  if (e instanceof ForbiddenError) return { ok: false, message: "You do not have permission to do that." };
  throw e; // includes Next.js redirect() signals
}

export const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
};
export const file = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return v instanceof File && v.size > 0 ? v : null;
};
