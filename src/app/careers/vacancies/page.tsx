import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Checklist, Faq, PageHero, Section, Steps } from "@/components/site/blocks";
import { openVacancies } from "@/server/services/recruitment";
import { formatDate, humanise } from "@/lib/format";
import { ArrowRight } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Cleaner vacancies in Nairobi", description: "Current cleaning and property-care vacancies at AUVIRA in Nairobi. Apply free on your phone; we never charge a fee to apply or to be hired.", alternates: { canonical: "/careers/vacancies" } };

async function List() {
  await connection();
  const list = await openVacancies();
  if (!list.length)
    return (
      <div className="rounded-[28px] bg-mist p-10 text-center">
        <p className="display text-[1.8rem]">No openings right now.</p>
        <p className="mx-auto mt-3 max-w-[44ch] text-ink-soft">We list only real, approved roles. Please check back soon.</p>
      </div>
    );
  return (
    <ul className="grid gap-3">
      {list.map((v) => (
        <li key={v.id}>
          <Link href={`/careers/vacancies/${v.slug}`} className="group flex flex-wrap items-center justify-between gap-4 rounded-[28px] bg-mist p-6 hover:bg-lime-soft">
            <span>
              <span className="display block text-[1.5rem]">{v.title}</span>
              <span className="mt-1 block text-sm text-ink-soft">{humanise(v.employmentType.toLowerCase())} · {v.areas.join(", ") || "Nairobi"}{v.closesAt ? ` · closes ${formatDate(v.closesAt)}` : ""}</span>
            </span>
            <span className="grid size-12 place-items-center rounded-full bg-lime transition group-hover:translate-x-1"><ArrowRight /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Vacancies() {
  return (
    <>
      <PageHero eyebrow="Careers" title="Open vacancies" lead="Cleaning and property-care jobs in Nairobi with training, proper records of your work and no fees, ever." crumbs={[{ href: "/careers", label: "Careers" }, { href: "/careers/vacancies", label: "Vacancies" }]} tone="mist" />
      <section className="mx-auto max-w-[1100px] px-5 py-16 sm:px-8">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-[28px] bg-mist" />}>
          <List />
        </Suspense>
      </section>
      <Section id="roles" title="The roles we hire for" tone="mist" intro="New openings are posted here as soon as they are approved. These are the kinds of jobs we recruit for.">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[
            ["Home cleaner", "Regular, deep and move-out cleaning in apartments and family homes, following the AUVIRA checklist."],
            ["Commercial cleaner", "Office, shop, school and clinic cleaning, often early mornings or after closing."],
            ["Post-construction cleaner", "Staged cleaning of new buildings and renovations, including fine dust and paint splashes."],
            ["Specialist technician", "Sofa and carpet cleaning, floor scrubbing and polishing, water tanks and kitchen degreasing."],
            ["Outdoor and garden crew", "Lawn mowing, hedge trimming, compound cleaning and garden maintenance."],
            ["Team leader", "Leads a team on site, checks the work against the checklist and talks to the customer."],
          ].map(([t, d]) => (
            <article key={t} className="rounded-[28px] bg-paper p-6">
              <h3 className="text-[1.1rem] font-bold">{t}</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">{d}</p>
            </article>
          ))}
        </div>
      </Section>
      <Section id="apply" title="How to apply">
        <Steps items={[{ title: "Choose a role", text: "Open a vacancy above and read what it involves." }, { title: "Apply on your phone", text: "Fill in the form in a few minutes. Have your national ID and phone number ready." }, { title: "Interview", text: "If you are shortlisted we invite you to an interview, which you can accept or move online." }, { title: "Train and start", text: "Complete the AUVIRA training, then receive your start date and first shifts." }]} />
      </Section>
      <Section id="look" title="What we look for" tone="sage">
        <Checklist items={["Reliable, on time and honest", "Respect for customers' homes and property", "Willing to learn and follow a written method", "Cleaning experience helps but is not always required", "A valid national ID", "A phone that can receive SMS"]} />
      </Section>
      <Section id="faq" title="Questions from applicants">
        <Faq
          id="faq-vacancies"
          items={[
            ["Do I have to pay to apply?", "No. AUVIRA never charges any fee to apply, to be interviewed, to be trained or to be hired. If anyone asks you for money in AUVIRA's name, do not pay and report it to us."],
            ["Do I need experience?", "Not always. Each vacancy says what it needs. We train everyone in the AUVIRA method before their first job."],
            ["Where will I work?", "In homes, offices and sites across Nairobi. Each vacancy lists the areas it covers."],
            ["There are no openings right now. What should I do?", "Check back here regularly. New roles are posted as soon as they are approved."],
          ]}
        />
      </Section>
    </>
  );
}
