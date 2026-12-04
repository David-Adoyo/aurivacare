import "server-only";
import { ForbiddenError, requireStaff, type SessionUser } from "./session";
import type { Action, Resource } from "./permissions";

/** For admin pages: returns the staff user, or null when the role lacks permission (page shows <Forbidden/>). */
export async function guard(resource: Resource, action: Action = "read"): Promise<SessionUser | null> {
  try {
    return await requireStaff(resource, action);
  } catch (e) {
    if (e instanceof ForbiddenError) return null;
    throw e;
  }
}
