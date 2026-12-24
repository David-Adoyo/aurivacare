import type { Metadata } from "next";
import Link from "next/link";
import { serviceHref } from "@/config/services";
import { CtaBand, NotchCard, PageHero, Section } from "@/components/site/blocks";
import { getBusiness } from "@/server/business";

export const metadata: Metadata = {
  title: "Cleaning services in Nairobi",
  description: "Home, office, post-construction, debris, garden, window and specialist cleaning in Nairobi. Book online or request a project quote.",
  alternates: { canonical: "/services" },
};

export default async function ServicesPage() {
  const families = (await getBusiness()).liveFamilies();
  return (
    <>
      <PageHero
        eyebrow="Services"
        title="Every kind of clean, handled properly."
        lead="Every service family, one standard. Book home and short-let cleans online, or request a quote for commercial, construction and specialist work."
        crumbs={[{ href: "/services", label: "Services" }]}
        image="ecosystem"
        actions={<><Link href="/book" className="btn btn-lime">Book a clean</Link><Link href="/quote" className="btn btn-ghost">Request a quote</Link></>}
      />
      <Section id="families" title="Choose a service family" intro="Each family page explains what is included, how it is priced and how to book.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {families.map((f) => (
            <NotchCard key={f.slug} href={serviceHref(f.slug)} title={f.name} text={f.short} image={f.image} />
          ))}
        </div>
      </Section>
      <Section id="a-z" title="All services, A to Z" tone="mist">
        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {families.map((f) => (
            <div key={f.slug}>
              <h3 className="font-bold"><Link href={serviceHref(f.slug)} className="hover:underline">{f.name}</Link></h3>
              <ul className="mt-3 grid gap-2 text-sm">
                {f.services.map((s) => (
                  <li key={s.slug}><Link href={serviceHref(f.slug, s.slug)} className="text-ink-soft hover:text-ink hover:underline">{s.name}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
      <CtaBand title="Not sure which service you need?" text="Describe the job and we will point you to the right service or put together a quote." primary={{ href: "/quote", label: "Describe the job" }} secondary={{ href: "/contact", label: "Talk to us" }} />
    </>
  );
}
