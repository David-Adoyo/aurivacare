import { families } from "@/config/services";
import type { BusinessValues } from "@/config/business";

/** One stable id, so service, article and page schemas can point at the same business. */
export const businessId = (base: string) => `${base}/#business`;

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

function to24h(raw: string): string | null {
  const m = raw.trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ?? "00";
  if (m[3] === "pm" && h < 12) h += 12;
  if (m[3] === "am" && h === 12) h = 0;
  if (h > 23 || Number(min) > 59) return null;
  return `${String(h).padStart(2, "0")}:${min}`;
}

/**
 * Turns support hours like "Mon–Fri, 9am–5pm" or "Mon-Sat 07:00-19:00" into
 * openingHoursSpecification. Anything it cannot read confidently is left out,
 * so search engines are never shown hours we are unsure of.
 */
export function parseHours(text: string | null) {
  if (!text) return undefined;
  const m = text.match(/^\s*([a-z]{3})[a-z]*\s*[–—-]\s*([a-z]{3})[a-z]*\s*,?\s*([\d:]+\s*(?:am|pm)?)\s*[–—-]\s*([\d:]+\s*(?:am|pm)?)\s*$/i);
  if (!m) return undefined;
  const from = DAY_KEYS.indexOf(m[1].toLowerCase()), to = DAY_KEYS.indexOf(m[2].toLowerCase());
  const opens = to24h(m[3]), closes = to24h(m[4]);
  if (from < 0 || to < from || !opens || !closes) return undefined;
  return [{ "@type": "OpeningHoursSpecification", dayOfWeek: DAYS.slice(from, to + 1), opens, closes }];
}

const clean = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && !v.length)));

/**
 * LocalBusiness (HouseCleaning) schema from the live business settings.
 * Confirmed facts only: no ratings, reviews or prices that could go stale.
 */
export function localBusinessJsonLd(v: BusinessValues, base: string) {
  const s = (k: keyof BusinessValues) => {
    const x = v[k];
    return x === null || x === undefined || x === "" ? undefined : Array.isArray(x) ? x.join(", ") : String(x);
  };
  const areas = (Array.isArray(v.SERVICE_AREAS) ? v.SERVICE_AREAS : [])
    .map(String)
    .filter((a) => a.trim() && !/^(none|n\/a|-)$/i.test(a.trim()));
  const areaServed = (areas.length ? areas : ["Nairobi"]).map((name) => ({ "@type": name === "Nairobi" ? "City" : "Place", name }));
  const phone = s("PHONE")?.replace(/\s/g, "");
  return clean({
    "@context": "https://schema.org",
    "@type": "HouseCleaning",
    "@id": businessId(base),
    name: "AUVIRA",
    legalName: s("LEGAL_ENTITY"),
    url: base,
    logo: `${base}/icon-512.png`,
    image: `${base}/icon-512.png`,
    slogan: "Professional cleaning. Trusted people. Better spaces.",
    description:
      "Professional cleaning and property care in Nairobi: home, office, Airbnb and post-construction cleaning. Book online, see your price before you pay, and pay by M-Pesa.",
    telephone: phone,
    email: s("INFO_EMAIL"),
    address: clean({
      "@type": "PostalAddress",
      streetAddress: s("OFFICE_ADDRESS"),
      addressLocality: "Nairobi",
      addressCountry: "KE",
    }),
    areaServed,
    openingHoursSpecification: parseHours(s("SUPPORT_HOURS") ?? null),
    currenciesAccepted: "KES",
    paymentAccepted: "M-Pesa",
    contactPoint: phone
      ? [clean({ "@type": "ContactPoint", contactType: "customer service", telephone: phone, email: s("SUPPORT_EMAIL"), areaServed: "KE", availableLanguage: ["English"] })]
      : undefined,
    potentialAction: { "@type": "ReserveAction", target: `${base}/book`, name: "Book a clean" },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Cleaning and property care services",
      itemListElement: families.filter((f) => !(Array.isArray(v.SERVICES_OFF) && v.SERVICES_OFF.includes(f.slug))).map((f) => ({
        "@type": "OfferCatalog",
        name: f.name,
        itemListElement: f.services.map((svc) => ({
          "@type": "Offer",
          itemOffered: { "@type": "Service", name: svc.name, url: `${base}/services/${f.slug}/${svc.slug}` },
        })),
      })),
    },
  });
}
