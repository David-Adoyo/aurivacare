import type { MetadataRoute } from "next";
import { families } from "@/config/services";
import { guides } from "@/content/guides";
import { neighbourhoods } from "@/content/neighbourhoods";
import { legalDocs } from "@/content/legal";
import { siteUrl } from "@/components/site/blocks";
import { getBusiness } from "@/server/business";

/** Public, indexable pages only. Portals, forms and APIs are excluded (see robots.ts). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const b = await getBusiness();
  const paths = [
    "/", "/services", "/regular-cleaning", "/how-it-works", "/pricing", "/trust-and-safety", "/business",
    "/locations", "/locations/nairobi", ...neighbourhoods.map((n) => `/locations/nairobi/${n.slug}`), "/about", "/help", "/contact",
    "/partners", "/careers", "/careers/vacancies", "/guides",
    ...(b.str("RECLEAN_PROMISE") ? ["/our-promise"] : []),
    ...families.flatMap((f) => [`/services/${f.slug}`, ...f.services.map((s) => `/services/${f.slug}/${s.slug}`)]),
    ...guides.map((g) => `/guides/${g.slug}`),
    ...legalDocs.map((d) => `/legal/${d.slug}`),
  ];
  return paths.map((p) => ({ url: `${base}${p === "/" ? "" : p}` }));
}
