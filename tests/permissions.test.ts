import { describe, expect, it } from "vitest";
import { can, MATRIX, STAFF_ROLES, ADMIN_NAV } from "@/server/auth/permissions";
import { normalisePhone } from "@/lib/format";
import { nextStages } from "@/lib/states";

describe("permission matrix", () => {
  it("restricts recruitment data to recruitment and super admin", () => {
    for (const r of STAFF_ROLES) {
      expect(can([r], "recruitment", "read")).toBe(r === "recruitment" || r === "super_admin");
    }
  });
  it("support sees masked contact only (reveal, never read)", () => {
    expect(can(["support"], "customer_contact", "read")).toBe(false);
    expect(can(["support"], "customer_contact", "reveal")).toBe(true);
  });
  it("auditor is read-only and excluded from personal data", () => {
    for (const [, actions] of Object.entries(MATRIX.auditor)) expect(actions).toEqual(["read"]);
    expect(can(["auditor"], "customer_contact", "reveal")).toBe(false);
    expect(can(["auditor"], "recruitment", "read")).toBe(false);
  });
  it("SEO editor can only reach SEO", () => {
    const nav = ADMIN_NAV.filter((n) => can(["seo_editor"], n.resource));
    expect(nav.map((n) => n.resource)).toEqual(["seo"]);
  });
  it("portal roles grant nothing in admin", () => {
    for (const r of ["customer", "partner", "applicant", "employee"]) expect(can([r], "dashboard")).toBe(false);
  });
  it("scheduler and hours: super admin and operations edit, finance reads and exports", () => {
    for (const r of STAFF_ROLES) {
      expect(can([r], "scheduling")).toBe(["super_admin", "operations", "finance"].includes(r));
      expect(can([r], "scheduling", "write")).toBe(r === "super_admin" || r === "operations");
      expect(can([r], "scheduling", "export")).toBe(r === "super_admin" || r === "finance");
    }
    expect(can(["employee"], "scheduling")).toBe(false);
  });
  it("only finance and super admin approve payouts", () => {
    for (const r of STAFF_ROLES) expect(can([r], "payouts", "approve")).toBe(r === "finance" || r === "super_admin");
  });
});

describe("phone normalisation", () => {
  it.each([
    ["0712 345 678", "+254712345678"],
    ["712345678", "+254712345678"],
    ["254712345678", "+254712345678"],
    ["+254 112 345 678", "+254112345678"],
    ["0112345678", "+254112345678"],
  ])("%s → %s", (i, o) => expect(normalisePhone(i)).toBe(o));
  it.each(["12345", "0812345678", "+1 415 555 0100", ""])("rejects %s", (i) => expect(normalisePhone(i)).toBeNull());
});

describe("application stages", () => {
  it("allows forward moves and rejection only", () => {
    expect(nextStages("new")).toEqual(["under_review", "shortlisted", "rejected"]);
    expect(nextStages("rejected")).toEqual([]);
  });
});
