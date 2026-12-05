import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { guides } from "@/content/guides";
import { businessId } from "@/lib/structured-data";
import { CtaBand, JsonLd, PageHero, Prose, siteUrl } from "@/components/site/blocks";
import { Blocks } from "@/components/site/BlockRenderer";
import { findFamily, serviceHref } from "@/config/services";

// Known params are prerendered; a refresh after an Admin save may render on request.
export const instant = false;

export function generateStaticParams() {
  return guides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  return g ? { title: g.title, description: g.description, alternates: { canonical: `/guides/${g.slug}` } } : {};
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  if (!g) notFound();
  const fam = findFamily(g.family);
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Article", headline: g.title, description: g.description, publisher: { "@type": "Organization", "@id": businessId(siteUrl()), name: "AUVIRA", url: siteUrl(), logo: `${siteUrl()}/icon-512.png` }, mainEntityOfPage: `${siteUrl()}/guides/${g.slug}` }} />
      <PageHero eyebrow={`Guide · ${g.minutes} min read`} title={g.title} lead={g.description} crumbs={[{ href: "/guides", label: "Guides" }, { href: `/guides/${g.slug}`, label: g.title }]} tone="mist" />
      <article className="mx-auto max-w-[860px] px-5 py-16 sm:px-8">
        <Prose><Blocks body={g.body} /></Prose>
        {fam && <p className="mt-10 rounded-[20px] bg-lime-soft p-5">Related service: <Link className="font-semibold underline" href={serviceHref(fam.slug)}>{fam.name}</Link></p>}
      </article>
      <CtaBand title="Rather leave it to us?" primary={{ href: "/book", label: "Book a clean" }} secondary={{ href: "/quote", label: "Request a quote" }} />
    </>
  );
}
