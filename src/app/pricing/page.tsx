import type { Metadata } from "next";
import { CtaBand, Faq, PageHero, Section, Checklist } from "@/components/site/blocks";
import { T } from "@/components/ui/T";
import { getBusiness } from "@/server/business";

export const metadata: Metadata = {
  title: "Pricing",
  description: "How AUVIRA CARE prices cleaning in Nairobi: confirmed before you pay, based on the space, the service and any extras. M-Pesa accepted.",
  alternates: { canonical: "/pricing" },
};

export default async function Pricing() {
  const b = await getBusiness();
  const rateCard = b.str("RATE_CARD");
  return (
    <>
      <PageHero eyebrow="Pricing" title="A clear price, confirmed before you pay." lead="We price by the space and the work, not by guesswork. You see and accept the price before any money moves." crumbs={[{ href: "/pricing", label: "Pricing" }]} />
      <Section id="factors" title="What affects the price" intro="Home cleans are priced from the property size and the service. Projects are quoted from the scope after review.">
        <Checklist items={["Service type: regular, deep, move-out or specialist", "Size: bedrooms, bathrooms or floor area", "Condition and access, for example parking or stairs", "Add-ons such as inside the oven or interior windows", "Frequency: recurring plans are scheduled together", "For projects: scope, site size, timings and compliance paperwork"]} />
      </Section>
      <Section id="rates" title="Rates" tone="sage">
        {rateCard ? (
          <p className="text-[1.05rem]">{rateCard}</p>
        ) : (
          <div className="rounded-[20px] bg-paper p-6">
            <p className="font-semibold">Our published rate card is being finalised.</p>
            <p className="mt-2 text-ink-soft">Until then, every booking receives a confirmed price from our team before you pay. <T k="RATE_CARD" /></p>
          </div>
        )}
      </Section>
      <Section id="payment" title="Paying">
        <Faq
          id="faq-pricing"
          items={[
            ["How do I pay?", "By M-Pesa. Accept the price in your account and approve the prompt on your phone. Card payments are not available yet."],
            ["Is there a deposit?", "Some bookings and projects need a deposit to secure the date. If so, it is shown with your confirmed price before you accept."],
            ["Do you issue invoices?", "Yes. Every accepted booking gets an invoice in your account. Businesses can add a KRA PIN for eTIMS invoicing."],
            ["What is your cancellation policy?", b.str("CANCELLATION_POLICY") ?? "Our cancellation policy is set out in our terms and shown before you book."],
          ]}
        />
      </Section>
      <CtaBand title="Get your price." primary={{ href: "/book", label: "Book a clean" }} secondary={{ href: "/quote", label: "Request a quote" }} />
    </>
  );
}
