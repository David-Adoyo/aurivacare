import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, PageHero, Section, Checklist, Steps } from "@/components/site/blocks";
import { T } from "@/components/ui/T";

export const metadata: Metadata = { title: { absolute: "About AUVIRA · Nairobi cleaning company" }, description: "AUVIRA is a Nairobi cleaning and property-care company for homes, businesses and building sites, built on trained people, clear prices and evidence of every job.", alternates: { canonical: "/about" } };

export default function About() {
  return (
    <>
      <PageHero eyebrow="About" title="Professional cleaning. Trusted people. Better spaces." lead="AUVIRA brings homes, businesses, partner companies and cleaning professionals onto one standard, so every clean is priced clearly, done properly and evidenced." image="about" crumbs={[{ href: "/about", label: "About" }]} />
      <Section id="story" title="Why AUVIRA exists" intro="Finding a reliable cleaner in Nairobi usually means a friend's recommendation, a price agreed on the phone and hoping for the best.">
        <div className="grid max-w-[75ch] gap-4 text-[1.02rem] leading-relaxed">
          <p>Customers rarely know what a clean will include, what it will cost until the end, or who will turn up. Businesses struggle to get a proper invoice. Good cleaners work hard for irregular pay, with no training, no equipment and no record of the jobs they have done well.</p>
          <p>AUVIRA was set up to fix that. We are a Nairobi cleaning and property-care company that treats cleaning as skilled work: written checklists for every service, trained and vetted people, prices confirmed before anyone pays, and photos and records that show the job was done.</p>
          <p>We clean homes, apartments and Airbnbs, offices, shops, schools and clinics, and new buildings before handover. Alongside our own teams, verified partner companies handle specialist and large jobs, so one booking can cover everything from a weekly home clean to a site clearance, with AUVIRA as the single point of contact.</p>
        </div>
      </Section>
      <Section id="how" title="How we work" tone="sage">
        <Steps items={[{ title: "One written method", text: "Every service has a checklist. Teams follow it, and you can see what is included before you book." }, { title: "Price first", text: "You see and accept the price before you pay. Nothing is added afterwards." }, { title: "Trained, vetted people", text: "ID checks, references where needed and AUVIRA training before anyone cleans for a customer." }, { title: "Proof and follow-up", text: "Check-ins, checklists and photos on larger jobs, reviews after every visit and a free re-clean if something was missed." }]} />
      </Section>
      <Section id="who" title="Who we work with">
        <div className="grid gap-4 md:grid-cols-2">
          {[
            ["Households", "Regular, deep and move-out cleaning for apartments and family homes.", "/services/residential-cleaning"],
            ["Businesses and landlords", "Scheduled office, retail, school and clinic cleaning on one contract with monthly eTIMS invoices.", "/business"],
            ["Developers and contractors", "Staged post-construction and handover cleaning, and debris clearance.", "/services/construction-cleaning"],
            ["Short-let hosts", "Airbnb turnovers and serviced-apartment cleaning between guests.", "/services/hospitality-property-care"],
          ].map(([t, d, h]) => (
            <Link key={h} href={h} className="rounded-[28px] bg-paper p-6 ring-1 ring-line hover:bg-lime-soft">
              <h3 className="text-[1.15rem] font-bold">{t}</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">{d}</p>
            </Link>
          ))}
        </div>
      </Section>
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
