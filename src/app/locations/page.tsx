import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, Faq, PageHero, Section, Steps } from "@/components/site/blocks";
import { locationFaqs, zones } from "@/content/nairobi";
import { neighbourhoods } from "@/content/neighbourhoods";
import { getBusiness } from "@/server/business";
import { T } from "@/components/ui/T";

export const metadata: Metadata = { title: "Areas we clean in Nairobi", description: "AUVIRA cleans homes, offices and sites across Nairobi: Westlands, Kilimani, Karen, Lavington, Kileleshwa, Runda, South B, Ruaka and more.", alternates: { canonical: "/locations" } };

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
      <Section id="zones" title="Across Nairobi" intro="Every part of the city has its own mix of homes, offices and sites. These are the jobs we do most often in each.">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {zones.map((z) => (
            <article key={z.name} className="rounded-[28px] bg-paper p-6 ring-1 ring-line">
              <h3 className="text-[1.15rem] font-bold">{z.name}</h3>
              <p className="mt-1 text-sm text-ink-soft">
                {z.estates.map((e, i) => {
                  const page = neighbourhoods.find((n) => n.name === e || n.area === e);
                  return <span key={e}>{i ? ", " : ""}{page ? <Link href={`/locations/nairobi/${page.slug}`} className="font-semibold text-ink underline underline-offset-2">{e}</Link> : e}</span>;
                })}
              </p>
              <p className="mt-3 text-[0.95rem] leading-relaxed">{z.text}</p>
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">{z.links.map((l) => <Link key={l.href} href={l.href} className="font-semibold underline underline-offset-4">{l.label}</Link>)}</p>
            </article>
          ))}
        </div>
      </Section>
      <Section id="how" title="How coverage works" tone="mist">
        <Steps items={[{ title: "Enter your estate", text: "Choose your area when you book or request a quote." }, { title: "We check the date", text: "We confirm a team can reach you on the date and time you chose." }, { title: "Price confirmed", text: "You see the full price before you pay anything." }, { title: "Same standard", text: "Every area gets the same checklist, the same vetted teams and the same re-clean promise." }]} />
      </Section>
      <Section id="faq" title="Questions about areas">
        <Faq items={locationFaqs} id="faq-locations" />
      </Section>
      <CtaBand title="Outside our current areas?" text="Enter your area when booking and leave your number; we will text you when we arrive." primary={{ href: "/book", label: "Check my area" }} />
    </>
  );
}
