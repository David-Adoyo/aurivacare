import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBusiness } from "@/server/business";
import { Checklist, CtaBand, Faq, PageHero, Section, Steps } from "@/components/site/blocks";

export const metadata: Metadata = {
  title: "Our re-clean promise",
  description: "If any part of your AUVIRA clean is not done to the agreed checklist, tell us within 24 hours and we come back and re-clean it free.",
  alternates: { canonical: "/our-promise" },
};

/** Hidden (404) until {{RECLEAN_PROMISE}} is set in Admin → Settings. */
export default async function OurPromise() {
  const b = await getBusiness();
  const promise = b.str("RECLEAN_PROMISE");
  if (!promise) notFound();
  const faq: [string, React.ReactNode][] = [
    ["Does a re-clean cost anything?", "No. The return visit, the cleaner's time and the supplies are on us."],
    ["What if I notice something after 24 hours?", "Tell us anyway. Outside the window we cannot promise a free re-clean, but we will always look at it with you."],
    ["Can I get my money back instead?", "We put things right first. If the re-clean still does not fix it, we refund or credit the part of the clean that was missed. You choose which."],
    ["Does this cover damage?", "Damage is handled separately and more seriously. Choose “Damage” when you report it from your booking page and our team will contact you."],
    ["Does it apply to business and contract cleaning?", "Yes, for every visit, unless your contract sets its own service levels. Where it does, the contract applies."],
  ];
  return (
    <>
      <PageHero
        eyebrow="Our re-clean promise"
        title="Not right? We come back and make it right. Free."
        lead="Every AUVIRA clean follows a checklist agreed before we start. If any part of it falls short, you do not pay twice and you do not have to argue."
        crumbs={[{ href: "/our-promise", label: "Our promise" }]}
        tone="lime"
      />

      <Section id="numbers" className="!pb-0">
        <ul className="grid gap-4 sm:grid-cols-3">
          {[
            ["24 hours", "to tell us, from the end of your clean"],
            ["48 hours", "for us to come back and re-clean it"],
            ["KES 0", "for the return visit, always"],
          ].map(([big, small]) => (
            <li key={big} className="rounded-[28px] bg-navy p-7 text-paper on-dark">
              <p className="display text-[2.6rem] leading-none text-lime">{big}</p>
              <p className="mt-3 text-[0.98rem] text-paper/80">{small}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="how" eyebrow="How it works" title="Three steps, no forms to print." intro="Most re-cleans are booked within a few hours of a report.">
        <Steps
          items={[
            { title: "Tell us within 24 hours", text: "Open your booking, choose “Re-clean request” under “Something not right?” and say what was missed. A photo helps." },
            { title: "We confirm the visit", text: "Our team checks the job checklist and photos, then books a return visit at a time that suits you." },
            { title: "We re-clean it, free", text: "A cleaner (where possible, a different one) comes back within 48 hours and redoes the areas that fell short." },
            { title: "Still not right?", text: "We refund or credit the part of the clean that was missed. Your choice." },
          ]}
        />
      </Section>

      <Section id="cover" title="What the promise covers" tone="sage">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h3 className="mb-4 text-[1.1rem] font-bold">Covered</h3>
            <Checklist cols={1} items={["Any task on your booked checklist that was missed or not done properly", "Rooms and areas included in what you booked", "Home, office, deep, move-in/move-out and post-construction cleans", "Every visit of a regular plan or contract"]} />
          </div>
          <div>
            <h3 className="mb-4 text-[1.1rem] font-bold">Not covered</h3>
            <Checklist cols={1} items={["Tasks or areas that were not part of the booking", "Permanent stains, wear or marks that cleaning cannot remove (we tell you on the day if we spot one)", "Areas the cleaner could not reach or was asked to leave", "Mess or use after the clean was finished", "Reports made more than 24 hours after the clean"]} />
          </div>
        </div>
      </Section>

      <Section id="terms" title="The promise in full">
        <p className="max-w-[65ch] whitespace-pre-line text-[1.05rem] leading-relaxed">{promise}</p>
      </Section>

      <Section id="faq" title="Questions">
        <Faq items={faq} id="promise-faq" />
      </Section>

      <CtaBand title="Book with confidence." text="Every clean is backed by this promise." primary={{ href: "/book", label: "Book a clean" }} secondary={{ href: "/help", label: "Help centre" }} />
    </>
  );
}
