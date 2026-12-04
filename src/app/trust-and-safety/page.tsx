import type { Metadata } from "next";
import { CtaBand, PageHero, Section, Checklist, Steps } from "@/components/site/blocks";
import { getBusiness } from "@/server/business";

export const metadata: Metadata = {
  title: "Trust and safety",
  description: "How AUVIRA CARE vets cleaners and partner companies, protects your data and handles payments, incidents and complaints.",
  alternates: { canonical: "/trust-and-safety" },
};

export default async function Trust() {
  const b = await getBusiness();
  const insurance = b.str("INSURANCE_COVER");
  return (
    <>
      <PageHero eyebrow="Trust and safety" title="Who comes into your space matters." lead="These are the checks and rules every AUVIRA CARE job runs on. We describe what we do; we do not publish claims we cannot evidence." crumbs={[{ href: "/trust-and-safety", label: "Trust and safety" }]} image="about" />
      <Section id="people" title="Our people">
        <Steps items={[{ title: "Identity verified", text: "Every cleaner's national ID is checked before they work with AUVIRA CARE." }, { title: "References", text: "References are checked for roles that require them." }, { title: "Trained", text: "The AUVIRA CARE method, safe chemical handling, colour-coded cloths and conduct in clients' homes." }, { title: "Supervised", text: "Jobs are tracked with check-in, checklists and before and after photos." }]} />
      </Section>
      <Section id="partners" title="Partner companies" tone="sage" intro="Specialist and large jobs may be delivered by verified partner companies. AUVIRA CARE remains your point of contact.">
        <Checklist items={["Company registration, KRA PIN, tax compliance and county permit checked", "Insurance, waste and pest-control licences verified and tracked to expiry", "Badges expire automatically when a document lapses", "Client details shared only with the partner awarded the job", "Quality sign-off by AUVIRA CARE operations before payout"]} />
      </Section>
      <Section id="data" title="Your data and payments">
        <Checklist items={["Payments run through M-Pesa; we never see or store your PIN", "A payment is marked paid only after M-Pesa confirms the exact amount", "Addresses and phone numbers are masked from staff who do not need them", "Every access to personal data by staff is logged", "Download or delete your data from your account settings", "Processing follows Kenya's Data Protection Act, 2019"]} />
      </Section>
      <Section id="cover" title="Insurance" tone="mist">
        <p className="max-w-[60ch] text-[1.05rem]">{insurance ?? "Details of our insurance cover will be published here once confirmed. We do not advertise cover we cannot evidence."}</p>
      </Section>
      <CtaBand title="Something not right?" text="Report an incident from your booking page or contact our team directly." primary={{ href: "/contact", label: "Contact us" }} secondary={{ href: "/help", label: "Help centre" }} />
    </>
  );
}
