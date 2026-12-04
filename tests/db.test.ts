import { describe, expect, it } from "vitest";
import { count } from "drizzle-orm";
import { getDb, schema } from "@/server/db";

describe("database", () => {
  it("migrates and seeds demo data", async () => {
    const db = await getDb();
    const [{ n }] = await db.select({ n: count() }).from(schema.users);
    expect(n).toBeGreaterThan(8);
    const demo = await db.select().from(schema.users);
    expect(demo.every((u) => u.isDemo)).toBe(true);
  });
});
