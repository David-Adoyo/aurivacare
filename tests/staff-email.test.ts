import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { sendStaffEmail } from "@/server/services/staff-email";
import { can } from "@/server/auth/permissions";
import { mailboxesFor, parseRecipients } from "@/lib/staff-email";
import type { SessionUser } from "@/server/auth/session";

const staff = (roles: string[], id = `staff-${roles[0]}`): SessionUser =>
  ({ id, name: "Jane Wanjiru", email: null, phone: null, roles, mfa: true, isDemo: false, notifySms: false }) as unknown as SessionUser;

describe("official staff email", () => {
  const env = { ...process.env };
  afterAll(() => {
    process.env = env;
    vi.unstubAllGlobals();
  });

  it("lets only super admin, operations and finance send, each from their own addresses", () => {
    for (const r of ["super_admin", "operations", "finance"]) expect(can([r], "email", "write")).toBe(true);
    for (const r of ["support", "recruitment", "partner_manager", "auditor", "seo_editor"]) expect(can([r], "email", "write")).toBe(false);
    expect(mailboxesFor(["super_admin"]).map((m) => m.address)).toContain("info@auvira.co.ke");
    expect(mailboxesFor(["operations"]).map((m) => m.address)).toEqual(["support@auvira.co.ke", "operations@auvira.co.ke"]);
    expect(mailboxesFor(["finance"]).map((m) => m.address)).toEqual(["support@auvira.co.ke", "accounts@auvira.co.ke"]);
    expect(parseRecipients("A@x.co.ke; b@y.com, a@x.co.ke nope")).toEqual({ ok: ["a@x.co.ke", "b@y.com"], bad: ["nope"] });
  });

  it("sends from the company address with replies to it, attaches files and logs the email", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const calls: Record<string, unknown>[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      calls.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ id: "em_1" }), { status: 200 });
    }));
    const u = staff(["finance"]);
    const file = new File([new Uint8Array([37, 80, 68, 70])], "Invoice AUV-1.pdf", { type: "application/pdf" });
    const r = await sendStaffEmail(u, { from: "accounts@auvira.co.ke", to: "client@example.com", cc: "boss@example.com", subject: "Invoice\nAUV-1", body: "Dear Client,\n\nPlease find the invoice attached.", files: [file] });
    expect(r.status).toBe("sent");
    expect(calls[0]).toMatchObject({ from: "AUVIRA Accounts <accounts@auvira.co.ke>", to: ["client@example.com"], cc: ["boss@example.com"], reply_to: "accounts@auvira.co.ke", subject: "Invoice AUV-1" });
    expect((calls[0].attachments as { filename: string }[])[0].filename).toBe("Invoice AUV-1.pdf");
    expect(String(calls[0].html)).toContain("Jane Wanjiru");
    const db = await getDb();
    const rows = await db.select().from(schema.staffEmails).where(eq(schema.staffEmails.senderUserId, u.id));
    expect(rows[0]).toMatchObject({ fromAddress: "accounts@auvira.co.ke", toAddresses: "client@example.com", status: "sent", attachmentNames: "Invoice AUV-1.pdf" });
  });

  it("refuses another role's address, bad recipients, unfilled templates and unsafe files", async () => {
    const ops = staff(["operations"]);
    const base = { from: "support@auvira.co.ke", to: "a@b.com", cc: "", subject: "Hello", body: "Hi there", files: [] as File[] };
    await expect(sendStaffEmail(ops, { ...base, from: "accounts@auvira.co.ke" })).rejects.toThrow(/can't send from/);
    await expect(sendStaffEmail(ops, { ...base, to: "not-an-email" })).rejects.toThrow(/Check these addresses/);
    await expect(sendStaffEmail(ops, { ...base, body: "Dear [name]," })).rejects.toThrow(/bracketed/);
    await expect(sendStaffEmail(ops, { ...base, files: [new File(["x"], "run.exe")] })).rejects.toThrow(/PDF, image/);
  });
});
