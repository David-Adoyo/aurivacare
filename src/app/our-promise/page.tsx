import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBusiness } from "@/server/business";
import { CtaBand, PageHero, Section } from "@/components/site/blocks";

export const metadata: Metadata = { title: "Our promise", alternates: { canonical: "/our-promise" } };

/** Hidden (404) until {{RECLEAN_PROMISE}} is confirmed by the business. */
export default async function OurPromise() {
  const b = await getBusiness();
  const promise = b.str("RECLEAN_PROMISE");
  if (!promise) notFound();
  return (
    <>
      <PageHero eyebrow="Our promise" title="If it is not right, we make it right." crumbs={[{ href: "/our-promise", label: "Our promise" }]} tone="lime" />
      <Section id="terms" title="The promise in full"><p className="max-w-[65ch] text-[1.05rem] leading-relaxed">{promise}</p></Section>
      <CtaBand title="Book with confidence." primary={{ href: "/book", label: "Book a clean" }} />
    </>
  );
}
