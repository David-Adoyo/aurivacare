import type { Metadata } from "next";
import { connection } from "next/server";
import { ContractForm } from "./ContractForm";
import { Checklist, Faq, PageHero, Section, Steps } from "@/components/site/blocks";
import { findService } from "@/config/services";
import { CONTRACT_SERVICES } from "@/lib/contracts";
import { getBusiness } from "@/server/business";
import { getSession } from "@/server/auth/session";
import { todayNairobi } from "@/lib/format";

export const metadata: Metadata = {
  title: "Regular cleaning contracts",
  description: "Weekly, twice-weekly or daily cleaning for homes, offices and short-lets in Nairobi, on a 3, 6 or 12-month contract with a fixed price per visit.",
  alternates: { canonical: "/regular-cleaning" },
};
export const instant = false;

export default async function RegularCleaningPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const b = await getBusiness();
  await connection();
  const sp = await searchParams;
  const user = await getSession();
  const services = CONTRACT_SERVICES.map((slug) => ({ value: slug, label: findService(slug)?.service.name ?? slug }));
  const notice = b.values.CONTRACT_NOTICE_DAYS;
  return (
    <>
      <PageHero
        eyebrow="Regular cleaning"
        title="The same trusted team, on a schedule."
        lead="For homes, offices, shops and short-lets that need cleaning every week, several times a week or every working day. One written contract, a fixed price per visit and one invoice a month."
        actions={<a href="#request" className="btn btn-lime">Request a contract</a>}
      />
      <Section eyebrow="How it works" title="From request to first visit">
        <Steps
          items={[
            { title: "Tell us what you need", text: "The space, how often, preferred days and how long a contract you want: 3, 6 or 12 months." },
            { title: "Get your contract", text: "We send a written contract with a fixed price per visit, the visit days and what each visit covers." },
            { title: "Accept online", text: "Read it in your account and accept it by typing your name. Nothing starts until you do." },
            { title: "Visits and one monthly bill", text: "Visits appear in your account. Each month is invoiced in advance and paid by M-Pesa." },
          ]}
        />
      </Section>
      <Section eyebrow="What you get" title="Why a contract works better" tone="mist">
        <Checklist
          items={[
            "A fixed price per visit for the whole term",
            "Regular days and a time window that suit you",
            "The same team wherever possible, who learn your space",
            "One invoice a month instead of paying per visit",
            "Visits tracked in your account, with a walk-through at the end of each one",
            `Pause or end it with ${notice ? `${notice} days'` : "written"} notice`,
          ]}
        />
      </Section>
      <Section id="request" eyebrow="Request a contract" title="Tell us about the space">
        <ContractForm
          services={services}
          minDate={todayNairobi(b.leadDays())}
          signedIn={!!user}
          initial={{ service: services.some((s) => s.value === sp.service) ? sp.service : undefined, name: user?.name ?? undefined, phone: user?.phone ?? undefined, email: user?.email ?? undefined }}
        />
      </Section>
      <Section eyebrow="Questions" title="Regular cleaning, answered">
        <Faq
          items={[
            ["Do I need to be home for every visit?", "Someone needs to let the team in and be able to check the work, or there must be an agreed arrangement such as a caretaker or reception. You choose this when you request the contract, and it is written into it."],
            ["How is the price worked out?", "We price each visit from the size of the space, what is included and how often we come. The monthly figure is the visit price times the visits scheduled that month."],
            ["Can I change the days later?", "Yes. Contact us and we agree the change in writing. The price stays fixed unless the scope or frequency changes."],
            ["What if I just need one clean?", "Book a one-time clean instead. It takes a few minutes and we confirm the price before anything is charged."],
          ]}
        />
      </Section>
    </>
  );
}
