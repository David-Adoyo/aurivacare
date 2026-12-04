import "server-only";
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";

/** Fixed-window limiter stored in the database (works across instances with Postgres). */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<{ ok: boolean; retryAfter: number }> {
  const db = await getDb();
  const now = new Date();
  const [row] = await db.select().from(schema.rateLimits).where(eq(schema.rateLimits.key, key));
  if (!row || now.getTime() - row.windowStart.getTime() > windowSec * 1000) {
    await db
      .insert(schema.rateLimits)
      .values({ key, windowStart: now, count: 1 })
      .onConflictDoUpdate({ target: schema.rateLimits.key, set: { windowStart: now, count: 1 } });
    return { ok: true, retryAfter: 0 };
  }
  if (row.count >= limit) {
    return { ok: false, retryAfter: Math.ceil((row.windowStart.getTime() + windowSec * 1000 - now.getTime()) / 1000) };
  }
  await db.update(schema.rateLimits).set({ count: sql`${schema.rateLimits.count} + 1` }).where(eq(schema.rateLimits.key, key));
  return { ok: true, retryAfter: 0 };
}
