import { describe, expect, it } from "vitest";
import { businessDefaults } from "@/config/business";
import { localBusinessJsonLd, parseHours } from "@/lib/structured-data";

describe("parseHours", () => {
  it("reads the common forms", () => {
    expect(parseHours("Mon–Fri, 9am–5pm")).toEqual([{ "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "09:00", closes: "17:00" }]);
    expect(parseHours("Mon-Sat 07:00-19:30")?.[0]).toMatchObject({ dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "07:00", closes: "19:30" });
    expect(parseHours("Monday – Sunday, 12pm – 12am")?.[0]).toMatchObject({ opens: "12:00", closes: "00:00" });
  });
  it("leaves out anything it cannot read", () => {
    expect(parseHours("Weekdays, office hours")).toBeUndefined();
    expect(parseHours("Fri–Mon, 9am–5pm")).toBeUndefined();
    expect(parseHours(null)).toBeUndefined();
  });
});

type Ld = Record<string, unknown> & { openingHoursSpecification: { dayOfWeek: string[] }[]; hasOfferCatalog: { itemListElement: unknown[] } };

describe("localBusinessJsonLd", () => {
  const base = "https://auvira.co.ke";
  it("builds a HouseCleaning business from settings", () => {
    const j = localBusinessJsonLd({ ...businessDefaults, LEGAL_ENTITY: "Example Ltd", SERVICE_AREAS: ["Nairobi", "None", "Kilimani"] }, base) as unknown as Ld;
    expect(j["@type"]).toBe("HouseCleaning");
    expect(j["@id"]).toBe(`${base}/#business`);
    expect(j.telephone).toBe("+254786111185");
    expect(j.legalName).toBe("Example Ltd");
    expect(j.areaServed).toEqual([{ "@type": "City", name: "Nairobi" }, { "@type": "Place", name: "Kilimani" }]);
    expect(j.address).toEqual({ "@type": "PostalAddress", addressLocality: "Nairobi", addressCountry: "KE" });
    expect(j.openingHoursSpecification[0].dayOfWeek).toHaveLength(5);
    expect(j.hasOfferCatalog.itemListElement.length).toBeGreaterThan(5);
    expect(JSON.stringify(j)).not.toMatch(/aggregateRating|review/i);
  });
  it("omits unset values instead of publishing blanks", () => {
    const j = localBusinessJsonLd({ ...businessDefaults, LEGAL_ENTITY: null, SERVICE_AREAS: null, SUPPORT_HOURS: "by appointment" }, base) as unknown as Ld;
    expect("legalName" in j).toBe(false);
    expect("openingHoursSpecification" in j).toBe(false);
    expect(j.areaServed).toEqual([{ "@type": "City", name: "Nairobi" }]);
  });
});
