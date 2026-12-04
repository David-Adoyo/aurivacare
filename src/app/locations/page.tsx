import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, PageHero, Section } from "@/components/site/blocks";
import { getBusiness } from "@/server/business";
import { T } from "@/components/ui/T";

export const metadata: Metadata = { title: "Locations", description: "Where AUVIRA CARE cleans in Nairobi.", alternates: { canonical: "/locations" } };

export default async function Locations() {
  const b = await getBusiness();
  const areas = b.areas();
  return (
    <>
      <PageHero eyebrow="Locations" title="Cleaning across Nairobi." lead="We are starting in Nairobi and growing area by area. Check your estate below or enter it when you book." crumbs={[{ href: "/locations", label: "Locations" }]} tone="mist" />
      <Section id="cities" title="Cities">
        <Link href="/locations/nairobi" className="group flex items-center justify-between rounded-[28px] bg-navy p-8 text-paper on-dark">
          <span className="display text-[2.4rem] text-lime">Nairobi</span>
          <span className="btn btn-lime">See areas</span>
        </Link>
      </Section>
      <Section id="areas" title="Areas we cover" tone="sage">
        {areas.length ? <ul className="flex flex-wrap gap-2">{areas.map((a) => <li key={a} className="rounded-full bg-paper px-4 py-2 text-sm font-semibold">{a}</li>)}</ul> : <p>Our confirmed coverage list will be published here. <T k="SERVICE_AREAS" /></p>}
      </Section>
      <CtaBand title="Outside our current areas?" text="Enter your area when booking and leave your number; we will text you when we arrive." primary={{ href: "/book", label: "Check my area" }} />
    </>
  );
}
