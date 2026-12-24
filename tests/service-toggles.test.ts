import { describe, expect, it } from "vitest";
import { businessDefaults, makeBusiness } from "@/config/business";
import { families } from "@/config/services";

describe("service families switched on and off", () => {
  it("shows every family when nothing is switched off", () => {
    const b = makeBusiness({ ...businessDefaults });
    expect(b.liveFamilies().map((f) => f.slug)).toEqual(families.map((f) => f.slug));
    expect(b.serviceOn("deep-cleaning")).toBe(true);
  });

  it("hides a switched-off family and its services, and stops instant booking for them", () => {
    const b = makeBusiness({ ...businessDefaults, SERVICES_OFF: ["residential-cleaning"], LAUNCH_SERVICES: ["deep-cleaning", "airbnb-turnover"] });
    expect(b.familyOn("residential-cleaning")).toBe(false);
    expect(b.liveFamilies().some((f) => f.slug === "residential-cleaning")).toBe(false);
    expect(b.serviceOn("deep-cleaning")).toBe(false);
    expect(b.isBookable("deep-cleaning")).toBe(false);
    expect(b.bookableSlugs()).not.toContain("deep-cleaning");
    // Other families are untouched.
    expect(b.serviceOn("airbnb-turnover")).toBe(true);
    expect(b.isBookable("airbnb-turnover")).toBe(true);
  });

  it("treats unknown services as off", () => {
    expect(makeBusiness({ ...businessDefaults }).serviceOn("not-a-service")).toBe(false);
  });

  it("switches off a single service while the rest of its family stays on", () => {
    const b = makeBusiness({ ...businessDefaults, SERVICES_OFF: ["laundry-and-ironing"], LAUNCH_SERVICES: ["deep-cleaning"] });
    expect(b.serviceOn("laundry-and-ironing")).toBe(false);
    expect(b.serviceOn("deep-cleaning")).toBe(true);
    expect(b.isBookable("deep-cleaning")).toBe(true);
    const res = b.liveFamily("residential-cleaning");
    expect(res?.services.map((s) => s.slug)).not.toContain("laundry-and-ironing");
    expect(res?.services.map((s) => s.slug)).toContain("deep-cleaning");
  });

  it("hides a family when every service in it is switched off", () => {
    const fam = families.find((f) => f.slug === "debris-clearance")!;
    const b = makeBusiness({ ...businessDefaults, SERVICES_OFF: fam.services.map((s) => s.slug) });
    expect(b.familyOn("debris-clearance")).toBe(true);
    expect(b.liveFamily("debris-clearance")).toBeNull();
    expect(b.liveFamilies().some((f) => f.slug === "debris-clearance")).toBe(false);
  });
});
