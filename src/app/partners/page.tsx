import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, Faq, PageHero, Section, Steps, Checklist } from "@/components/site/blocks";

export const metadata: Metadata = {
  title: "Partner with AUVIRA CARE",
  description: "For registered cleaning, facilities and waste companies in Nairobi: get verified, see anonymised contract opportunities and quote online.",
  alternates: { canonical: "/partners" },
};

export default function Partners() {
  return (
    <>
      <PageHero eyebrow="For cleaning companies" title="Win well-scoped work. Get paid properly." lead="AUVIRA CARE sources and manages the client. Verified partner companies quote on anonymised opportunities, deliver to a clear scope and are paid after sign-off." image="partners" crumbs={[{ href: "/partners", label: "Partners" }]} actions={<><Link href="/partners/register" className="btn btn-lime">Register your company</Link><Link href="/login?as=partner" className="btn btn-ghost">Partner log in</Link></>} />
      <Section id="how" title="How the partner network works">
        <Steps items={[{ title: "Register", text: "Company details, categories, areas and capacity." }, { title: "Get verified", text: "Upload registration, KRA, tax compliance and permit. Add insurance and licences for badges." }, { title: "Quote", text: "See opportunities that match you. Quote before the deadline and edit until it closes." }, { title: "Deliver", text: "On award you get the client details and a work order. Upload evidence, get signed off, get paid." }]} />
      </Section>
      <Section id="rules" title="Fair, clear rules" tone="sage">
        <Checklist items={["You only see jobs that match your categories, areas and valid badges", "Client names and addresses are shared only with the awarded partner", "Every quotation is compared on scope, method and price, not price alone", "Expired documents pause the related badge automatically", "Payouts are recorded against each signed-off work order", "AUVIRA CARE manages the client relationship and communication"]} />
      </Section>
      <Section id="faq" title="Questions">
        <Faq id="faq-partners" items={[["Is there a fee to join?", "No registration fee. Our commercial model is set out in the partner terms you accept at registration."], ["Who can join?", "Registered companies with a KRA PIN, tax compliance and a county business permit. Specialist categories need the relevant licence."], ["Can I contact the client directly?", "After award, yes, for the job. AUVIRA CARE remains the client's contracting party."]]} />
      </Section>
      <CtaBand title="Ready to be verified?" primary={{ href: "/partners/register", label: "Register your company" }} />
    </>
  );
}
