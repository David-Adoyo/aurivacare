import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, Faq, PageHero, Section, Steps } from "@/components/site/blocks";

export const metadata: Metadata = {
  title: "How it works",
  description: "How AUVIRA CARE works for customers, businesses, partner companies and cleaning professionals: from request to verified, paid and reviewed.",
  alternates: { canonical: "/how-it-works" },
};

const tracks = [
  {
    id: "homes",
    label: "Homes & short-lets",
    steps: [
      { title: "Book online", text: "Choose the service, the space and a date. Takes a few minutes on your phone." },
      { title: "We confirm", text: "Operations confirms the price and the team. Nothing is charged until you accept." },
      { title: "Pay by M-Pesa", text: "Accept the price, get an invoice and approve the M-Pesa prompt on your phone." },
      { title: "Track and review", text: "Follow progress in your account, then rate the clean once it is done." },
    ],
  },
  {
    id: "business",
    label: "Businesses & projects",
    steps: [
      { title: "Request a quote", text: "Describe the site, scope and timings. Add your KRA PIN for eTIMS invoicing." },
      { title: "Site review", text: "A project lead reviews the scope and may arrange a site visit." },
      { title: "Written quote", text: "Accept online. Deposits and milestones are agreed in the quote." },
      { title: "Delivery with evidence", text: "Work is checked against the scope with before and after photos." },
    ],
  },
  {
    id: "partners",
    label: "Partner companies",
    steps: [
      { title: "Register and verify", text: "Upload registration, KRA, tax compliance and permits. Insurance and licences unlock badges." },
      { title: "See opportunities", text: "Anonymised, area-level jobs that match your categories and badges." },
      { title: "Quote and get awarded", text: "Submit a quotation before the deadline. Client details are shared only on award." },
      { title: "Deliver and get paid", text: "Check in, upload evidence, get signed off. Payouts are tracked in your portal." },
    ],
  },
  {
    id: "professionals",
    label: "Cleaning professionals",
    steps: [
      { title: "Apply", text: "Choose a vacancy and apply from your phone. AUVIRA CARE never charges applicants." },
      { title: "Interview", text: "Accept or reschedule interview invitations in your dashboard." },
      { title: "Train", text: "Complete the AUVIRA CARE method, safety and conduct modules." },
      { title: "Start work", text: "Receive your shifts and jobs once you are onboarded." },
    ],
  },
];

export default function HowItWorks() {
  return (
    <>
      <PageHero eyebrow="How it works" title="Simple for you. Rigorous behind the scenes." lead="Every job runs through the same steps: a clear request, a confirmed price, verified people and evidence that the work was done." crumbs={[{ href: "/how-it-works", label: "How it works" }]} tone="mist" />
      <nav aria-label="Jump to" className="mx-auto mt-10 flex max-w-[1320px] flex-wrap gap-2 px-5 sm:px-8 lg:px-[clamp(32px,6vw,112px)]">
        {tracks.map((t) => <a key={t.id} href={`#${t.id}`} className="inline-flex min-h-11 items-center rounded-full bg-mist px-4 text-sm font-semibold hover:bg-lime">{t.label}</a>)}
      </nav>
      {tracks.map((t, i) => (
        <Section key={t.id} id={t.id} title={t.label} tone={i % 2 ? "sage" : undefined}>
          <Steps items={t.steps} />
        </Section>
      ))}
      <Section id="faq" title="Common questions">
        <Faq
          id="faq-how"
          items={[
            ["When do I pay?", "Only after you accept a confirmed price or quote. You pay by M-Pesa from your account; card payments are not yet available."],
            ["Who does the work?", "AUVIRA CARE's own trained cleaners, or for specialist and large jobs, a verified partner company that AUVIRA CARE awards and supervises. You always deal with AUVIRA CARE."],
            ["What if something goes wrong?", "Report it from your booking page and our team will respond. Our cancellation and re-clean policies are set out in our terms."],
          ]}
        />
      </Section>
      <CtaBand title="Start with what you need." primary={{ href: "/book", label: "Book a clean" }} secondary={{ href: "/quote", label: "Request a quote" }} />
      <p className="sr-only"><Link href="/help">Help centre</Link></p>
    </>
  );
}
