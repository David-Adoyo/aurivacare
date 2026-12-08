import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, Faq, PageHero, Section } from "@/components/site/blocks";
import { getBusiness } from "@/server/business";
import { PromiseDisclaimer } from "@/components/site/PromiseDisclaimer";

export const metadata: Metadata = { title: "Help centre and FAQs", description: "Answers about booking a cleaner, M-Pesa payments, eTIMS invoices, cancellations, quotes, the re-clean promise, partners and careers at AUVIRA.", alternates: { canonical: "/help" } };

export default async function Help() {
  const b = await getBusiness();
  const p = (k: Parameters<typeof b.str>[0], fallback: string) => b.str(k) ?? fallback;
  const groups: { id: string; title: string; items: [string, string][] }[] = [
    { id: "booking", title: "Booking", items: [["How do I book?", "Use Book a clean, choose your service, describe the space, pick a date and confirm your phone number. We confirm the price before you pay."], ["Can I book for someone else?", "Yes. Enter the address and access instructions for the property and your own phone number for updates."], ["How do I reschedule or cancel?", "Open the booking in your account. " + p("CANCELLATION_POLICY", "Our cancellation policy is shown before you confirm.")]] },
    { id: "payments", title: "Payments and invoices", items: [["How do I pay?", "By M-Pesa from your invoice page. Approve the prompt on your phone with your PIN."], ["My M-Pesa payment did not show.", "Wait a minute and press 'check now' on the invoice. If money left your account but the invoice is unpaid, contact us with the M-Pesa message."], ["Can I get an eTIMS invoice?", "Yes. Add your KRA PIN when you request a quote, or contact us to add it to an existing invoice."]] },
    { id: "quality", title: "Quality and safety", items: [["What if I am not happy with the clean?", p("RECLEAN_PROMISE", "Report it from your booking page within 24 hours and our team will review it with you.")], ["What products do you use?", p("SUPPLIES_POLICY", "Our supplies policy will be published here. You can always ask us to use your own products.")], ["How do I report damage or an incident?", "Use 'Something not right?' on the booking page. Choose Damage or Safety incident and describe what happened."]] },
    { id: "partners", title: "Partners and careers", items: [["How do partner companies join?", "Register on the partners page and upload your company documents for verification."], ["Do you charge applicants?", "Never. AUVIRA does not charge any fee to apply or to be hired. Report anyone who asks."]] },
  ];
  const promiseSet = !!b.str("RECLEAN_PROMISE");
  return (
    <>
      <PageHero eyebrow="Help" title="How can we help?" crumbs={[{ href: "/help", label: "Help" }]} tone="mist" />
      <nav aria-label="Topics" className="mx-auto mt-10 flex max-w-[1320px] flex-wrap gap-2 px-5 sm:px-8 lg:px-[clamp(32px,6vw,112px)]">
        {groups.map((g) => <a key={g.id} href={`#${g.id}`} className="inline-flex min-h-11 items-center rounded-full bg-mist px-4 text-sm font-semibold hover:bg-lime">{g.title}</a>)}
      </nav>
      {groups.map((g) => (
        <Section key={g.id} id={g.id} title={g.title}>
          <Faq items={g.items} id={`faq-${g.id}`} />
          {g.id === "quality" && promiseSet && <PromiseDisclaimer compact link className="mt-6 max-w-[68ch]" />}
        </Section>
      ))}
      <CtaBand title="Still need help?" primary={{ href: "/contact", label: "Contact us" }} />
      <p className="sr-only"><Link href="/legal/terms">Terms</Link></p>
    </>
  );
}
