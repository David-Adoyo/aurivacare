import type { MetadataRoute } from "next";
import { siteUrl } from "@/components/site/blocks";
import { searchIndexing } from "@/config/business";

export default function robots(): MetadataRoute.Robots {
  // Previews and staging are never crawled.
  if (!searchIndexing()) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/account", "/partners/app", "/careers/app", "/admin", "/book", "/quote", "/login", "/api/"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
