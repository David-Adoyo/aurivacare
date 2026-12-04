import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, Faq, PageHero, Section, Steps, Checklist } from "@/components/site/blocks";

export const metadata: Metadata = { title: "Careers", description: "Cleaning jobs in Nairobi with AUVIRA CARE: training, fair treatment and no fees to apply.", alternates: { canonical: "/careers" } };

export default function Careers() {
  return (
    <>
      <PageHero eyebrow="Careers" title="Skilled work, done with pride." lead="Join a team that trains you properly, equips you well and treats cleaning as the skilled work it is." image="careers" crumbs={[{ href: "/careers", label: "Careers" }]} actions={<><Link href="/careers/vacancies" className="btn btn-lime">See open roles</Link><Link href="/login?as=applicant" className="btn btn-ghost">Applicant log in</Link></>} />
      <Section id="offer" title="What to expect">
        <Checklist items={["Training in the AUVIRA CARE method, safety and conduct", "Proper equipment and protective gear for the job", "Clear schedules shared on your phone", "Respectful treatment in clients' homes and sites", "No fees, ever: AUVIRA CARE never charges applicants"]} />
      </Section>
      <Section id="process" title="How hiring works" tone="sage">
        <Steps items={[{ title: "Apply", text: "Choose a role and apply in a few minutes on your phone." }, { title: "Interview", text: "We invite shortlisted applicants. Accept or reschedule online." }, { title: "Train", text: "Complete the AUVIRA CARE training modules." }, { title: "Start", text: "Receive your start date and first shifts." }]} />
      </Section>
      <Section id="faq" title="Questions">
        <Faq id="faq-careers" items={[["Do I need experience?", "Some roles do; others train you from the start. Each vacancy lists its requirements."], ["What if no roles are open?", "Check back soon. We only list real, approved vacancies."], ["Someone asked me for money for a job. Is that you?", "No. AUVIRA CARE never charges applicants. Please report it to us."]]} />
      </Section>
      <CtaBand title="Find your role." primary={{ href: "/careers/vacancies", label: "Open vacancies" }} />
    </>
  );
}
