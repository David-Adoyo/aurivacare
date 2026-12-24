import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { families, findFamily, serviceHref } from "@/config/services";
import { familyCopy } from "@/content/services";
import { getBusiness } from "@/server/business";
import { getPricing } from "@/server/pricing";
import { fromPrice } from "@/lib/pricing";
import { formatKES } from "@/lib/format";
import { Checklist, CtaBand, Faq, NotchCard, PageHero, Section } from "@/components/site/blocks";

// Known params are prerendered; a refresh after an Admin save may render on request.
export const instant = false;

export function generateStaticParams() {
  return families.map((f) => ({ family: f.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ family: string }> }): Promise<Metadata> {
  const { family } = await params;
  const f = findFamily(family);
  const c = familyCopy[family];
  if (!f || !c) return {};
  return { title: c.title, description: c.lead, alternates: { canonical: serviceHref(f.slug) } };
}

export default async function FamilyPage({ params }: { params: Promise<{ family: string }> }) {
  const b = await getBusiness();
  const { family } = await params;
  const f = b.liveFamily(family);
  const c = familyCopy[family];
  if (!f || !c || !b.familyOn(f.slug)) notFound();
  const anyBookable = f.services.some((s) => b.isBookable(s.slug));
  const cfg = await getPricing();
  const priceOf = (slug: string) => {
    const p = b.isBookable(slug) ? fromPrice(cfg, slug) : null;
    return p ? `From ${formatKES(p.kes * 100)}` : undefined;
  };
  return (
    <>
      <PageHero
        eyebrow={f.name}
        title={c.title}
        lead={c.lead}
        image={f.image}
        crumbs={[{ href: "/services", label: "Services" }, { href: serviceHref(f.slug), label: f.name }]}
        actions={
          <>
            <Link href={anyBookable ? "/book" : `/quote?projectType=${encodeURIComponent(f.name)}`} className="btn btn-lime">{anyBookable ? "Book now" : "Request a quote"}</Link>
            <Link href="/how-it-works" className="btn btn-ghost">How it works</Link>
          </>
        }
      />
      <Section id="services" title="What we do" intro={c.intro}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {f.services.map((s) => (
            <NotchCard key={s.slug} href={serviceHref(f.slug, s.slug)} title={s.name} text={s.quoteOnly || s.regulated ? "Quoted after a site check." : b.isBookable(s.slug) ? "Book online in minutes." : "Request a quote."} tag={s.regulated ? "Licensed referral" : s.quoteOnly ? "Quote" : "Book or quote"} price={priceOf(s.slug)} />
          ))}
        </div>
      </Section>
      <Section id="why" title="How we work" tone="sage">
        <Checklist items={c.why} />
      </Section>
      <Section id="faq" title="Questions" intro={<>More answers on our <Link href="/help" className="underline">help page</Link>.</>}>
        <Faq items={c.faqs} id={`faq-${f.slug}`} />
      </Section>
      <CtaBand title={`Ready when you are.`} primary={anyBookable ? { href: "/book", label: "Book a clean" } : { href: "/quote", label: "Request a quote" }} secondary={{ href: "/contact", label: "Ask a question" }} />
    </>
  );
}
