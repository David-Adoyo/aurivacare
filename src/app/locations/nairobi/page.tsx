import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, PageHero, Section, NotchCard } from "@/components/site/blocks";
import { families, serviceHref } from "@/config/services";
import { getBusiness } from "@/server/business";
import { T } from "@/components/ui/T";

export const metadata: Metadata = {
  title: "Cleaning services in Nairobi",
  description: "Home, office, construction, garden and specialist cleaning across Nairobi estates. Book online or request a quote.",
  alternates: { canonical: "/locations/nairobi" },
};

export default async function Nairobi() {
  const b = await getBusiness();
  const areas = b.areas();
  return (
    <>
      <PageHero eyebrow="Nairobi" title="Cleaning and property care in Nairobi." lead="From apartments in Kilimani to offices in Upper Hill and sites on Mombasa Road, AUVIRA CARE brings vetted teams and one standard to every space." crumbs={[{ href: "/locations", label: "Locations" }, { href: "/locations/nairobi", label: "Nairobi" }]} image="hero" actions={<Link href="/book" className="btn btn-lime">Book in Nairobi</Link>} />
      <Section id="areas" title="Estates we serve" intro="Coverage is confirmed area by area. If yours is not listed, enter it when you book and we will let you know.">
        {areas.length ? <ul className="flex flex-wrap gap-2">{areas.map((a) => <li key={a} className="rounded-full bg-mist px-4 py-2 text-sm font-semibold">{a}</li>)}</ul> : <p className="text-ink-soft"><T k="SERVICE_AREAS" /></p>}
      </Section>
      <Section id="services" title="Services in Nairobi" tone="mist">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {families.map((f) => <NotchCard key={f.slug} href={serviceHref(f.slug)} title={f.name} text={f.short} />)}
        </div>
      </Section>
      <CtaBand title="Book a clean in Nairobi." primary={{ href: "/book", label: "Book now" }} secondary={{ href: "/quote", label: "Request a quote" }} />
    </>
  );
}
