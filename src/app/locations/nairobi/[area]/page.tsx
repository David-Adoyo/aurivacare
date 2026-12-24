import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Checklist, CtaBand, Faq, JsonLd, PageHero, Section, siteUrl } from "@/components/site/blocks";
import { findNeighbourhood, neighbourhoods } from "@/content/neighbourhoods";
import { findService, serviceHref } from "@/config/services";
import { getBusiness } from "@/server/business";
import { getPricing } from "@/server/pricing";
import { priceJob, zoneFor } from "@/lib/pricing";
import { formatKES } from "@/lib/format";
import { businessId } from "@/lib/structured-data";
import { WhatsApp } from "@/components/ui/icons";

export function generateStaticParams() {
  return neighbourhoods.map((n) => ({ area: n.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ area: string }> }): Promise<Metadata> {
  const n = findNeighbourhood((await params).area);
  if (!n) return {};
  return { title: n.title, description: n.description, alternates: { canonical: `/locations/nairobi/${n.slug}` } };
}

export default async function NeighbourhoodPage({ params }: { params: Promise<{ area: string }> }) {
  const n = findNeighbourhood((await params).area);
  if (!n) notFound();
  const [b, cfg] = await Promise.all([getBusiness(), getPricing()]);
  const zone = zoneFor(cfg, n.area);
  const jobs = n.jobs
    .map((j) => {
      const found = findService(j.slug);
      if (!found || !b.familyOn(found.family.slug)) return null;
      const href = serviceHref(found.family.slug, found.service.slug);
      const bookable = b.isBookable(j.slug);
      const p = bookable ? priceJob(cfg, { serviceSlug: j.slug, area: n.area, bedrooms: j.bedrooms, bathrooms: j.bathrooms, sizeSqm: j.sizeSqm, seats: j.seats }) : null;
      return { ...j, href, bookable, kes: p && p.review.length === 0 ? p.totalKes : null, from: p?.totalKes ?? null };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
  const anyBookable = jobs.some((j) => j.bookable);
  const bookHref = `/book?area=${encodeURIComponent(n.area)}`;
  const wa = b.whatsappHref(`Hello AUVIRA, I'd like a clean in ${n.name}.`);
  const url = `${siteUrl()}/locations/nairobi/${n.slug}`;
  const nearby = n.nearby.map(findNeighbourhood).filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: n.title,
          serviceType: "Cleaning services",
          description: n.description,
          url,
          areaServed: { "@type": "Place", name: `${n.name}, Nairobi`, containedInPlace: { "@type": "City", name: "Nairobi" } },
          provider: { "@type": "HouseCleaning", "@id": businessId(siteUrl()), name: "AUVIRA", url: siteUrl() },
          ...(jobs.some((j) => j.from)
            ? { offers: { "@type": "AggregateOffer", priceCurrency: "KES", lowPrice: Math.min(...jobs.filter((j) => j.from).map((j) => j.from!)), offerCount: jobs.filter((j) => j.from).length } }
            : {}),
        }}
      />
      <PageHero
        eyebrow={`Nairobi · ${n.name}`}
        title={n.title}
        lead={n.lead}
        image="hero"
        crumbs={[{ href: "/locations", label: "Locations" }, { href: "/locations/nairobi", label: "Nairobi" }, { href: `/locations/nairobi/${n.slug}`, label: n.name }]}
        actions={
          <>
            <Link href={anyBookable ? bookHref : "/quote"} className="btn btn-lime">{anyBookable ? `Book in ${n.name}` : "Request a quote"}</Link>
            {wa.startsWith("https://wa.me/") && <a href={wa} target="_blank" rel="noopener" className="btn btn-ghost"><WhatsApp /> Ask on WhatsApp</a>}
          </>
        }
      />
      <Section id="about" title={`Cleaning in ${n.name}`}>
        <div className="grid max-w-3xl gap-4 text-[1.05rem] leading-relaxed text-ink-soft">
          {n.intro.map((p) => <p key={p}>{p}</p>)}
        </div>
      </Section>
      <Section id="prices" title={`Prices in ${n.name}`} tone="sage" intro={`Worked out with today's rates for ${n.name}, including products, equipment and travel. Your exact price updates as you book.`}>
        <div className="rounded-[20px] bg-paper p-6">
          <table className="w-full text-[0.98rem]">
            <thead>
              <tr className="border-b border-line text-left text-sm text-ink-soft"><th className="py-2 font-semibold">Job</th><th className="py-2 text-right font-semibold">Price</th></tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.label} className="border-b border-line/60">
                  <td className="py-2.5"><Link href={j.href} className="font-semibold hover:underline">{j.label}</Link></td>
                  <td className="py-2.5 text-right font-semibold tabular-nums">{j.kes != null ? formatKES(j.kes * 100) : j.from != null ? `From ${formatKES(j.from * 100)}` : "Quoted"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-sm text-ink-soft">
            Weekday prices. Travel to {n.name} ({formatKES(zone.feeKes * 100)}) is included. Weekend dates, add-ons and heavier jobs change the price, and you see it before you accept.
            Prices marked &ldquo;from&rdquo; are checked by our team before you pay. <Link href="/pricing" className="underline">How pricing works</Link>.
          </p>
        </div>
      </Section>
      <Section id="homes" title={`Homes and spaces in ${n.name}`}>
        <Checklist items={n.homes} />
      </Section>
      <Section id="plan" title={`What we plan for in ${n.name}`} tone="mist">
        <div className="grid gap-4 md:grid-cols-3">
          {n.plan.map((p) => (
            <article key={p.title} className="rounded-[28px] bg-paper p-6 ring-1 ring-line">
              <h3 className="text-[1.1rem] font-bold">{p.title}</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">{p.text}</p>
            </article>
          ))}
        </div>
      </Section>
      <Section id="covers" title="Roads and estates we cover" intro="Not listed? Enter your address when you book; if we can't reach it on your date, we tell you before you pay.">
        <ul className="flex flex-wrap gap-2">{n.covers.map((c) => <li key={c} className="rounded-full bg-mist px-4 py-2 text-sm font-semibold">{c}</li>)}</ul>
      </Section>
      <Section id="faq" title={`Questions from ${n.name}`} tone="sage">
        <Faq items={n.faqs} id={`faq-${n.slug}`} />
      </Section>
      {nearby.length > 0 && (
        <Section id="nearby" title="Nearby areas">
          <ul className="flex flex-wrap gap-3">
            {nearby.map((x) => <li key={x.slug}><Link href={`/locations/nairobi/${x.slug}`} className="btn btn-ghost">Cleaning in {x.name}</Link></li>)}
            <li><Link href="/locations/nairobi" className="btn btn-ghost">All of Nairobi</Link></li>
          </ul>
        </Section>
      )}
      <CtaBand title={`Book a clean in ${n.name}.`} text="Price confirmed before you pay. M-Pesa accepted." primary={anyBookable ? { href: bookHref, label: "Book now" } : { href: "/quote", label: "Request a quote" }} secondary={anyBookable ? { href: "/quote", label: "Request a quote" } : { href: "/contact", label: "Ask a question" }} />
    </>
  );
}
