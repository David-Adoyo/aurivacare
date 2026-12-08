import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { hashPassword, verifyPassword } from "@/server/crypto";
import { staffResetConfirm, staffResetRequest } from "@/server/actions/auth";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("staff password reset", () => {
  it("emails a code to staff only, and answers the same for unknown emails", async () => {
    const db = await getDb();
    const [u] = await db.insert(schema.users).values({ email: "ops@reset.test", name: "Ops", passwordHash: hashPassword("old-password-123") }).returning();
    await db.insert(schema.userRoles).values({ userId: u.id, role: "operations" });

    const unknown = (await staffResetRequest(null, fd({ email: "nobody@reset.test" })))!;
    expect(unknown.ok).toBe(true);
    expect((unknown.data as { sandboxCode?: string }).sandboxCode).toBeUndefined();

    const r = (await staffResetRequest(null, fd({ email: "OPS@reset.test" })))!;
    expect(r.ok).toBe(true);
    const code = (r.data as { sandboxCode?: string }).sandboxCode!;
    expect(code).toMatch(/^\d{6}$/);

    // Bad inputs keep the step and say what is wrong.
    const short = (await staffResetConfirm(null, fd({ target: "ops@reset.test", code, password: "short", confirm: "short" })))!;
    expect(short.errors?.password).toBeTruthy();
    const wrong = (await staffResetConfirm(null, fd({ target: "ops@reset.test", code: code === "000000" ? "111111" : "000000", password: "brand-new-password-1", confirm: "brand-new-password-1" })))!;
    expect(wrong.errors?.code).toBeTruthy();

    await db.insert(schema.sessions).values({ id: "sess-reset-test", userId: u.id, expiresAt: new Date(Date.now() + 3600e3) } as typeof schema.sessions.$inferInsert);
    const ok = (await staffResetConfirm(null, fd({ target: "ops@reset.test", code, password: "brand-new-password-1", confirm: "brand-new-password-1" })))!;
    expect(ok.ok).toBe(true);
    const [after] = await db.select().from(schema.users).where(eq(schema.users.id, u.id));
    expect(verifyPassword("brand-new-password-1", after.passwordHash)).toBe(true);
    expect(verifyPassword("old-password-123", after.passwordHash)).toBe(false);
    expect(await db.select().from(schema.sessions).where(eq(schema.sessions.userId, u.id))).toHaveLength(0);

    // The code works once.
    const again = (await staffResetConfirm(null, fd({ target: "ops@reset.test", code, password: "another-password-22", confirm: "another-password-22" })))!;
    expect(again.ok).toBe(false);
  });
});
