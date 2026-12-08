import type { Metadata } from "next";
import { CtaBand, Faq, PageHero, Section, Checklist } from "@/components/site/blocks";
import { getBusiness } from "@/server/business";
import { getPricing } from "@/server/pricing";
import { priceJob } from "@/lib/pricing";
import { families } from "@/config/services";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Cleaning prices in Nairobi",
  description: "How AUVIRA prices cleaning in Nairobi: confirmed before you pay, based on the space, the service and any extras. M-Pesa accepted.",
  alternates: { canonical: "/pricing" },
};

const zoneArea = "Kilimani";

export default async function Pricing() {
  const b = await getBusiness();
  const rateCard = b.str("RATE_CARD");
  const cfg = await getPricing();
  // "From" prices: a small, typical job in Zone A on a weekday, with today's rules.
  const rows = families.flatMap((f) =>
    f.services
      .filter((s) => b.isBookable(s.slug) && cfg.services[s.slug])
      .map((s) => {
        const r = cfg.services[s.slug];
        const job = r.unit === "rooms" ? { bedrooms: 1, bathrooms: 1, label: "1-bedroom home" } : r.unit === "sqm" ? { sizeSqm: 100, label: "100 m²" } : r.unit === "seats" ? { seats: 3, label: "3-seat sofa" } : { label: "per visit" };
        const p = priceJob(cfg, { serviceSlug: s.slug, area: zoneArea, ...job });
        return p ? { slug: s.slug, name: s.name, label: job.label, kes: p.totalKes } : null;
      })
      .filter((x): x is NonNullable<typeof x> => !!x),
  );
  return (
    <>
      <PageHero eyebrow="Pricing" title="A clear price, confirmed before you pay." lead="We price by the space and the work, not by guesswork. You see your price as you book, and accept it before any money moves." crumbs={[{ href: "/pricing", label: "Pricing" }]} />
      <Section id="factors" title="What affects the price" intro="Home cleans are priced from the property size and the service. Projects are quoted from the scope after review.">
        <Checklist items={["Service type: regular, deep, move-out or specialist", "Size: bedrooms, bathrooms or floor area", "Condition and access, for example parking or stairs", "Add-ons such as inside the oven or interior windows", "Frequency: recurring plans are scheduled together", "For projects: scope, site size, timings and compliance paperwork"]} />
      </Section>
      <Section id="rates" title="Rates" tone="sage">
        {rows.length > 0 ? (
          <div className="rounded-[20px] bg-paper p-6">
            <table className="w-full text-[0.98rem]">
              <thead>
                <tr className="border-b border-line text-left text-sm text-ink-soft"><th className="py-2 font-semibold">Service</th><th className="py-2 font-semibold">Typical job</th><th className="py-2 text-right font-semibold">From</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.slug} className="border-b border-line/60">
                    <td className="py-2.5 font-semibold"><Link href={`/book?service=${r.slug}`} className="hover:underline">{r.name}</Link></td>
                    <td className="py-2.5 text-ink-soft">{r.label}</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">KES {r.kes.toLocaleString("en-KE")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 text-sm text-ink-soft">
              Prices include products, equipment and travel within central Nairobi on a weekday. Your exact price updates as you book: size, condition, add-ons, area and
              weekend dates all count. Most bookings are priced instantly; larger or unusual jobs are confirmed by our team before you pay.
            </p>
            {rateCard && <p className="mt-3 text-sm">{rateCard}</p>}
          </div>
        ) : (
          <div className="rounded-[20px] bg-paper p-6">
            <p className="font-semibold">Every booking gets a confirmed price before you pay.</p>
            {rateCard && <p className="mt-2 text-ink-soft">{rateCard}</p>}
          </div>
        )}
      </Section>
      <Section id="payment" title="Paying">
        <Faq
          id="faq-pricing"
          items={[
            ["How do I pay?", "By M-Pesa. Accept the price in your account and approve the prompt on your phone. Card payments are not available yet."],
            ["Is there a deposit?", b.depositPercent() ? `Yes. Once you accept the agreed price, a ${b.depositPercent()}% deposit by M-Pesa secures your date. The deposit and the balance are both shown with your price before you accept.` : "No deposit is needed. You pay the confirmed price by M-Pesa after you accept it."],
            ["Do you issue invoices?", "Yes. Every accepted booking gets an invoice in your account. Businesses can add a KRA PIN for eTIMS invoicing."],
            ["What is your cancellation policy?", b.str("CANCELLATION_POLICY") ?? "Our cancellation policy is set out in our terms and shown before you book."],
          ]}
        />
      </Section>
      <CtaBand title="Get your price." primary={{ href: "/book", label: "Book a clean" }} secondary={{ href: "/quote", label: "Request a quote" }} />
    </>
  );
}
