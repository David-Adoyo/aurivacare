import type { Metadata } from "next";
import Link from "next/link";
import { Checklist, CtaBand, PageHero, Section, NotchCard } from "@/components/site/blocks";
import { nairobiNeeds, zones } from "@/content/nairobi";
import { neighbourhoods } from "@/content/neighbourhoods";
import { families, serviceHref } from "@/config/services";
import { getBusiness } from "@/server/business";
import { T } from "@/components/ui/T";

export const metadata: Metadata = {
  title: "Cleaners in Nairobi: homes, offices and sites",
  description: "Vetted cleaners for Nairobi homes, offices, Airbnbs and building sites, from Westlands and Kilimani to Karen and South B. Price confirmed first, pay by M-Pesa.",
  alternates: { canonical: "/locations/nairobi" },
};

export default async function Nairobi() {
  const b = await getBusiness();
  const areas = b.areas();
  return (
    <>
      <PageHero eyebrow="Nairobi" title="Cleaning and property care in Nairobi." lead="From apartments in Kilimani to offices in Upper Hill and sites on Mombasa Road, AUVIRA brings vetted teams and one standard to every space." crumbs={[{ href: "/locations", label: "Locations" }, { href: "/locations/nairobi", label: "Nairobi" }]} image="hero" actions={<Link href="/book" className="btn btn-lime">Book in Nairobi</Link>} />
      <Section id="areas" title="Estates we serve" intro="Coverage is confirmed area by area. If yours is not listed, enter it when you book and we will let you know.">
        {areas.length ? <ul className="flex flex-wrap gap-2">{areas.map((a) => <li key={a} className="rounded-full bg-mist px-4 py-2 text-sm font-semibold">{a}</li>)}</ul> : <p className="text-ink-soft"><T k="SERVICE_AREAS" /></p>}
      </Section>
      <Section id="guides" title="Cleaning by neighbourhood" intro="Local prices, the homes we clean and what we plan for in each area.">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {neighbourhoods.map((n) => (
            <li key={n.slug}>
              <Link href={`/locations/nairobi/${n.slug}`} className="block rounded-[20px] bg-mist p-5 transition-colors hover:bg-lime-soft">
                <span className="font-bold">Cleaning in {n.name}</span>
                <span className="mt-1 block text-sm text-ink-soft">{n.homes[0]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>
      <Section id="services" title="Services in Nairobi" tone="mist">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {families.map((f) => <NotchCard key={f.slug} href={serviceHref(f.slug)} title={f.name} text={f.short} />)}
        </div>
      </Section>
      <Section id="city" title="Cleaning for how Nairobi lives" intro="Nairobi's seasons, water and building boom shape what a good clean looks like. Our checklists are written for them.">
        <div className="grid gap-4 sm:grid-cols-2">
          {nairobiNeeds.map((n) => (
            <article key={n.title} className="rounded-[28px] bg-paper p-6 ring-1 ring-line">
              <h3 className="text-[1.1rem] font-bold">{n.title}</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">{n.text}</p>
            </article>
          ))}
        </div>
      </Section>
      <Section id="neighbourhoods" title="Popular jobs by neighbourhood" tone="sage">
        <ul className="grid gap-3 md:grid-cols-2">
          {zones.map((z) => (
            <li key={z.name} className="rounded-[20px] bg-paper p-5">
              <p className="font-bold">{z.name}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{z.text}</p>
              <p className="mt-2 flex flex-wrap gap-x-4 text-sm">{z.links.map((l) => <Link key={l.href} href={l.href} className="font-semibold underline underline-offset-4">{l.label}</Link>)}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Section id="why" title="Why Nairobi customers book AUVIRA">
        <Checklist items={["Price confirmed before you pay, by M-Pesa", "Vetted, ID-checked and trained cleaners", "One written checklist for every job", "Before and after photos on larger jobs", "eTIMS invoices for businesses and landlords", "A free re-clean if anything on the checklist was missed"]} />
      </Section>
      <CtaBand title="Book a clean in Nairobi." primary={{ href: "/book", label: "Book now" }} secondary={{ href: "/quote", label: "Request a quote" }} />
    </>
  );
}
