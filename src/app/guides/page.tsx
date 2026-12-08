import type { Metadata } from "next";
import { guides } from "@/content/guides";
import { NotchCard, PageHero, Section } from "@/components/site/blocks";
import { findFamily } from "@/config/services";

export const metadata: Metadata = { title: "Cleaning guides and checklists", description: "Practical cleaning guides for Nairobi homes, rentals, offices and construction sites.", alternates: { canonical: "/guides" } };

export default function Guides() {
  return (
    <>
      <PageHero eyebrow="Guides" title="Practical advice from the people who clean." crumbs={[{ href: "/guides", label: "Guides" }]} tone="mist" />
      <Section id="all-guides" title="All guides" intro="Checklists and explainers for homes, rentals, Airbnbs, offices and building sites in Nairobi. Free to use, whether or not you book with us.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {guides.map((g) => <NotchCard key={g.slug} href={`/guides/${g.slug}`} title={g.title} text={g.description} tag={`${findFamily(g.family)?.name ?? "Guide"} · ${g.minutes} min`} />)}
        </div>
      </Section>
    </>
  );
}
