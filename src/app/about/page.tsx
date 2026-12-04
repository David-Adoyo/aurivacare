import type { Metadata } from "next";
import { CtaBand, PageHero, Section, Checklist } from "@/components/site/blocks";
import { T } from "@/components/ui/T";

export const metadata: Metadata = { title: "About AUVIRA CARE", description: "AUVIRA CARE is a Nairobi cleaning and property-care company built on trained people, clear prices and evidence of every job.", alternates: { canonical: "/about" } };

export default function About() {
  return (
    <>
      <PageHero eyebrow="About" title="Professional cleaning. Trusted people. Better spaces." lead="AUVIRA CARE brings homes, businesses, partner companies and cleaning professionals onto one standard, so every clean is priced clearly, done properly and evidenced." image="about" crumbs={[{ href: "/about", label: "About" }]} />
      <Section id="what" title="What we believe" intro="Cleaning is skilled work. When it is organised properly, customers get consistency and cleaners get fair, dignified work.">
        <Checklist items={["Train people properly and give them the right equipment", "Confirm prices before anyone pays", "Share client details only with the people doing the job", "Prove the work with photos and checklists", "Pay partners and staff on time", "Never publish claims we cannot evidence"]} />
      </Section>
      <Section id="company" title="Company details" tone="mist">
        <dl className="grid gap-3 sm:grid-cols-[200px_1fr]">
          <dt className="text-ink-soft">Legal entity</dt><dd className="font-semibold"><T k="LEGAL_ENTITY" /></dd>
          <dt className="text-ink-soft">KRA PIN</dt><dd className="font-semibold"><T k="KRA_PIN" /></dd>
          <dt className="text-ink-soft">Office</dt><dd className="font-semibold"><T k="OFFICE_ADDRESS" fallback="Nairobi, Kenya" /></dd>
          <dt className="text-ink-soft">Support hours</dt><dd className="font-semibold"><T k="SUPPORT_HOURS" /></dd>
        </dl>
      </Section>
      <CtaBand title="Work with us." primary={{ href: "/book", label: "Book a clean" }} secondary={{ href: "/careers", label: "Join the team" }} />
    </>
  );
}
