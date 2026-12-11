import { describe, expect, it } from "vitest";
import { STARTER_PRICING, fromPrice, priceJob, zoneFor } from "@/lib/pricing";
import { neighbourhoods } from "@/content/neighbourhoods";
import { findService } from "@/config/services";

describe("from prices and neighbourhood pages", () => {
  it("quotes a small central-Nairobi job as the 'from' price", () => {
    const p = fromPrice(STARTER_PRICING, "deep-cleaning")!;
    expect(p.kes).toBe(priceJob(STARTER_PRICING, { serviceSlug: "deep-cleaning", area: "Kilimani", bedrooms: 1, bathrooms: 1 })!.totalKes);
    expect(p.phrase).toBe("for a 1-bedroom home");
    expect(fromPrice(STARTER_PRICING, "post-construction-cleaning")).toBeNull(); // quoted after a site check
  });

  it("has unique neighbourhoods that use real services and known pricing zones", () => {
    expect(new Set(neighbourhoods.map((n) => n.slug)).size).toBe(neighbourhoods.length);
    for (const n of neighbourhoods) {
      expect(zoneFor(STARTER_PRICING, n.area).name).not.toBe("Other areas");
      for (const j of n.jobs) expect(findService(j.slug), `${n.slug}: ${j.slug}`).not.toBeNull();
      for (const x of n.nearby) expect(neighbourhoods.some((m) => m.slug === x), `${n.slug} → ${x}`).toBe(true);
      expect(n.description.length).toBeLessThanOrEqual(160);
      expect(n.title.length).toBeLessThanOrEqual(60);
    }
  });
});
