import "server-only";
import { headers } from "next/headers";
import { getDb, schema } from "./db";

export type Actor = { id: string; roles: string[] } | null;

export async function audit(
  actor: Actor,
  action: string,
  resourceType: string,
  resourceId: string | null,
  meta?: Record<string, unknown>,
) {
  const db = await getDb();
  let ip: string | null = null;
  try {
    const h = await headers();
    ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  } catch {
    // outside a request (seed, tests)
  }
  await db.insert(schema.auditLogs).values({
    actorUserId: actor?.id ?? null,
    actorRoles: actor?.roles.join(",") ?? "system",
    action,
    resourceType,
    resourceId,
    meta: meta ?? null,
    ip,
  });
}

/** Record a status transition + audit entry. */
export async function recordStatus(
  actor: Actor,
  entity: string,
  entityId: string,
  fromStatus: string | null,
  toStatus: string,
  note?: string,
) {
  const db = await getDb();
  await db.insert(schema.statusHistory).values({ entity, entityId, fromStatus, toStatus, byUserId: actor?.id ?? null, note });
  await audit(actor, "status_change", entity, entityId, { from: fromStatus, to: toStatus, note });
}
