import type { Metadata } from "next";
import { getBusiness } from "@/server/business";
import Link from "next/link";
import { CtaBand, Faq, NotchCard, PageHero, Section, Checklist } from "@/components/site/blocks";
import { serviceHref } from "@/config/services";

export const metadata: Metadata = {
  title: "Cleaning for businesses and property managers",
  description: "Scheduled, multi-site and project cleaning for offices, property managers, developers and hospitality in Nairobi, with written scopes and eTIMS invoices.",
  alternates: { canonical: "/business" },
};

export default async function Business() {
  const b = await getBusiness();
  const b2b = b.liveFamilies().filter((f) => ["commercial-cleaning", "construction-cleaning", "debris-clearance", "exterior-window-cleaning", "hospitality-property-care", "specialist-cleaning"].includes(f.slug));
  return (
    <>
      <PageHero eyebrow="For business" title="One partner for every space you manage." lead="Offices, estates, sites and short-let portfolios: written scopes, supervised teams, evidence of every job and invoices your finance team can file." image="business" crumbs={[{ href: "/business", label: "For business" }]} actions={<><Link href="/quote" className="btn btn-lime">Request a quote</Link><Link href="/contact?topic=Quote" className="btn btn-ghost">Talk to us</Link></>} />
      <Section id="why" title="Built for procurement" intro="Everything you need to approve a cleaning contract, without chasing.">
        <Checklist cols={3} items={["Written scope, schedule and service levels", "KRA-compliant invoices with eTIMS support", "Before and after photo evidence on every job", "Verified partner companies for specialist work", "One point of contact across all your sites", "Deposits and milestones agreed in the quote"]} />
      </Section>
      <Section id="services" title="Business services" tone="mist">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {b2b.map((f) => <NotchCard key={f.slug} href={serviceHref(f.slug)} title={f.name} text={f.short} image={f.image} />)}
        </div>
      </Section>
      <Section id="faq" title="Questions">
        <Faq id="faq-business" items={[["Can you cover several sites?", "Yes. We scope each site and can consolidate them on one contract and invoice."], ["Do you sign NDAs and site inductions?", "Yes. Add requirements such as inductions, method statements or insurance certificates to your quote request."], ["Who supervises the work?", "AUVIRA operations. Where a partner company delivers, AUVIRA awards the work, checks the evidence and signs it off."]]} />
      </Section>
      <CtaBand title="Tell us about your sites." primary={{ href: "/quote", label: "Request a quote" }} />
    </>
  );
}
