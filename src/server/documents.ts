import { redirect } from "next/navigation";
import { getSession, type SessionUser } from "./auth/session";
import { can, isStaffRole, type Resource } from "./auth/permissions";
import { audit } from "./audit";

/**
 * Who is opening a document. Staff need the resource's read permission (and a
 * completed second step); customers may only open their own records.
 */
export async function documentViewer(next: string): Promise<SessionUser> {
  const u = await getSession();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

export function staffCan(u: SessionUser, resource: Resource) {
  return u.mfa && u.roles.some(isStaffRole) && can(u.roles, resource, "read");
}

export async function logDocument(u: SessionUser, kind: string, id: string, meta?: Record<string, unknown>) {
  await audit({ id: u.id, roles: u.roles }, "view_document", kind, id, meta);
}
