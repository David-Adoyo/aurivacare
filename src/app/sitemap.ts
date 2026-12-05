import type { MetadataRoute } from "next";
import { families } from "@/config/services";
import { guides } from "@/content/guides";
import { legalDocs } from "@/content/legal";
import { siteUrl } from "@/components/site/blocks";

/** Public, indexable pages only. Portals, forms and APIs are excluded (see robots.ts). */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const paths = [
    "/", "/services", "/regular-cleaning", "/how-it-works", "/pricing", "/trust-and-safety", "/business",
    "/locations", "/locations/nairobi", "/about", "/help", "/contact",
    "/partners", "/partners/register", "/careers", "/careers/vacancies", "/guides",
    ...(process.env.RECLEAN_PROMISE ? ["/our-promise"] : []),
    ...families.flatMap((f) => [`/services/${f.slug}`, ...f.services.map((s) => `/services/${f.slug}/${s.slug}`)]),
    ...guides.map((g) => `/guides/${g.slug}`),
    ...legalDocs.map((d) => `/legal/${d.slug}`),
  ];
  return paths.map((p) => ({ url: `${base}${p === "/" ? "" : p}` }));
}
