import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { JsonLd, PageHero, Section, Checklist, siteUrl } from "@/components/site/blocks";
import { vacancyBySlug } from "@/server/services/recruitment";
import { getBusiness } from "@/server/business";
import { humanise } from "@/lib/format";

export const instant = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const v = await vacancyBySlug(slug);
  if (!v || v.status !== "open") return { title: "Vacancy closed", robots: { index: false } };
  return { title: v.title, description: v.summary, alternates: { canonical: `/careers/vacancies/${v.slug}` }, robots: v.isDemo ? { index: false } : undefined };
}

export default async function Vacancy({ params }: { params: Promise<{ slug: string }> }) {
  const b = await getBusiness();
  await connection();
  const { slug } = await params;
  const v = await vacancyBySlug(slug);
  if (!v || v.status === "draft") notFound();
  const open = v.status === "open";
  const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
  return (
    <>
      {open && !v.isDemo && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "JobPosting",
            title: v.title,
            description: `${v.summary}\n\nResponsibilities:\n${v.responsibilities}\n\nRequirements:\n${v.requirements}`,
            datePosted: v.postedAt?.toISOString().slice(0, 10),
            validThrough: v.closesAt ?? undefined,
            employmentType: v.employmentType,
            hiringOrganization: { "@type": "Organization", name: b.str("LEGAL_ENTITY") ?? "AUVIRA CARE", sameAs: siteUrl() },
            jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: "Nairobi", addressCountry: "KE" } },
            directApply: true,
          }}
        />
      )}
      <PageHero eyebrow={humanise(v.employmentType.toLowerCase())} title={v.title} lead={v.summary} crumbs={[{ href: "/careers", label: "Careers" }, { href: "/careers/vacancies", label: "Vacancies" }, { href: `/careers/vacancies/${v.slug}`, label: v.title }]} actions={open ? <Link href={`/careers/vacancies/${v.slug}/apply`} className="btn btn-lime">Apply now</Link> : <span className="btn btn-ghost">This vacancy has closed</span>} />
      <Section id="role" title="The role"><Checklist items={lines(v.responsibilities)} cols={1} /></Section>
      <Section id="you" title="About you" tone="sage"><Checklist items={lines(v.requirements)} cols={1} /></Section>
      <Section id="details" title="Details">
        <dl className="grid max-w-xl gap-3 sm:grid-cols-[160px_1fr]">
          <dt className="text-ink-soft">Areas</dt><dd className="font-semibold">{v.areas.join(", ") || "Nairobi"}</dd>
          <dt className="text-ink-soft">Pay</dt><dd className="font-semibold">{v.payText ?? "Discussed at interview"}</dd>
          <dt className="text-ink-soft">References</dt><dd className="font-semibold">{v.requiresReferences ? "Required" : "Not required"}</dd>
        </dl>
        <p className="mt-8 rounded-[20px] bg-lime-soft p-5 text-sm">AUVIRA CARE never charges applicants any fee. If anyone asks you for money for this job, report it to us.</p>
        {open && <Link href={`/careers/vacancies/${v.slug}/apply`} className="btn btn-ink mt-8">Apply now</Link>}
      </Section>
    </>
  );
}
