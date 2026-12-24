import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { families, findFamily, serviceHref } from "@/config/services";
import { serviceCopy } from "@/content/services";
import { getBusiness } from "@/server/business";
import { getPricing } from "@/server/pricing";
import { fromPrice } from "@/lib/pricing";
import { formatKES } from "@/lib/format";
import { businessId } from "@/lib/structured-data";
import { WhatsApp } from "@/components/ui/icons";
import { Checklist, CtaBand, Faq, JsonLd, NotchCard, PageHero, Section, siteUrl } from "@/components/site/blocks";

// Known params are prerendered; a refresh after an Admin save may render on request.
export const instant = false;

export function generateStaticParams() {
  return families.flatMap((f) => f.services.map((s) => ({ family: f.slug, service: s.slug })));
}

function lookup(family: string, service: string) {
  const f = findFamily(family);
  const s = f?.services.find((x) => x.slug === service);
  const c = serviceCopy[service];
  return f && s && c ? { f, s, c } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ family: string; service: string }> }): Promise<Metadata> {
  const { family, service } = await params;
  const r = lookup(family, service);
  if (!r) return {};
  const more = " Vetted AUVIRA teams across Nairobi; price confirmed before you pay by M-Pesa.";
  const description = r.c.lead.length + more.length <= 160 ? r.c.lead + more : r.c.lead;
  return { title: `${r.s.name} in Nairobi`, description, alternates: { canonical: serviceHref(r.f.slug, r.s.slug) } };
}

export default async function ServicePage({ params }: { params: Promise<{ family: string; service: string }> }) {
  const b = await getBusiness();
  const { family, service } = await params;
  const r = lookup(family, service);
  if (!r || !b.serviceOn(r.s.slug)) notFound();
  const { f, s, c } = r;
  const bookable = b.isBookable(s.slug);
  const from = bookable ? fromPrice(await getPricing(), s.slug) : null;
  const cta = bookable ? { href: `/book?service=${s.slug}`, label: "Book this service" } : { href: `/quote?service=${s.slug}`, label: s.regulated ? "Request a licensed referral" : "Request a quote" };
  const wa = b.whatsappHref(`Hello AUVIRA, I'd like a price for ${s.name.toLowerCase()}.`);
  const hasWa = wa.startsWith("https://wa.me/");
  const siblings = f.services.filter((x) => x.slug !== s.slug);
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: s.name,
          serviceType: s.name,
          description: c.lead,
          areaServed: { "@type": "City", name: "Nairobi" },
          ...(from ? { offers: { "@type": "Offer", priceCurrency: "KES", price: from.kes, priceSpecification: { "@type": "PriceSpecification", minPrice: from.kes, priceCurrency: "KES" } } } : {}),
          provider: { "@type": "HouseCleaning", "@id": businessId(siteUrl()), name: "AUVIRA", url: siteUrl() },
          url: `${siteUrl()}${serviceHref(f.slug, s.slug)}`,
        }}
      />
      <PageHero
        eyebrow={f.name}
        title={s.name}
        lead={from ? <>{c.lead} <strong className="whitespace-nowrap">From {formatKES(from.kes * 100)}</strong> {from.phrase}, travel included.</> : c.lead}
        image={f.image}
        crumbs={[{ href: "/services", label: "Services" }, { href: serviceHref(f.slug), label: f.name }, { href: serviceHref(f.slug, s.slug), label: s.name }]}
        actions={<><Link href={cta.href} className="btn btn-lime">{cta.label}</Link>{hasWa ? <a href={wa} target="_blank" rel="noopener" className="btn btn-ghost"><WhatsApp /> Ask on WhatsApp</a> : <Link href="/pricing" className="btn btn-ghost">How pricing works</Link>}</>}
      />
      <Section id="included" title="What's included" intro={<><strong className="text-ink">Ideal for:</strong> {c.idealFor}</>}>
        <Checklist items={c.includes} />
        {s.regulated && (
          <p className="mt-6 rounded-[20px] bg-lime-soft p-5 text-sm">
            This is a regulated service. It is carried out only by providers holding the required licence, after an assessment. AUVIRA arranges the referral and stays your point of contact.
          </p>
        )}
      </Section>
      <Section id="booking" title={bookable ? "Book in four steps" : "How quoting works"} tone="sage">
        <ol className="grid gap-4 md:grid-cols-3">
          {(bookable
            ? ["Tell us about the space and pick a date.", "We confirm the price and team. Nothing is charged yet.", "Accept, pay by M-Pesa and track the job in your account."]
            : ["Describe the job, the site and your timings.", "A project lead reviews the scope and may visit the site.", "You receive a written quote to accept online."]
          ).map((t, i) => (
            <li key={t} className="rounded-[28px] bg-paper p-6">
              <span className="display grid size-11 place-items-center rounded-full bg-lime text-[1.3rem]">{i + 1}</span>
              <p className="mt-4 font-semibold">{t}</p>
            </li>
          ))}
        </ol>
      </Section>
      <Section id="faq" title="Questions">
        <Faq items={c.faqs} id={`faq-${s.slug}`} />
      </Section>
      {siblings.length > 0 && (
        <Section id="related" title={`More ${f.name.toLowerCase()}`} tone="mist">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {siblings.map((x) => <NotchCard key={x.slug} href={serviceHref(f.slug, x.slug)} title={x.name} text={serviceCopy[x.slug]?.lead ?? ""} />)}
          </div>
        </Section>
      )}
      <CtaBand title={bookable ? "Book in minutes." : "Get a written quote."} text="Price confirmed before you pay. M-Pesa accepted." primary={cta} secondary={hasWa ? { href: wa, label: "Ask on WhatsApp" } : { href: "/contact", label: "Ask a question" }} />
    </>
  );
}
