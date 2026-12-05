import { describe, expect, it } from "vitest";
import { resolveDeposit, standardDeposit } from "@/lib/deposit";

describe("standard deposit", () => {
  it("is a percentage of the total, rounded up to whole shillings", () => {
    expect(standardDeposit(650000, 40)).toBe(260000);
    expect(standardDeposit(333350, 40)).toBe(133400); // KES 1,333.40 → KES 1,334
    expect(standardDeposit(100000, 100)).toBe(100000);
    expect(standardDeposit(100000, 150)).toBe(100000);
  });
  it("0% or no total means no deposit", () => {
    expect(standardDeposit(650000, 0)).toBeNull();
    expect(standardDeposit(0, 40)).toBeNull();
  });
  it("a typed deposit wins; blank falls back to the standard", () => {
    expect(resolveDeposit(650000, 100000, 40)).toBe(100000);
    expect(resolveDeposit(650000, 0, 40)).toBe(0);
    expect(resolveDeposit(650000, null, 40)).toBe(260000);
  });
});
