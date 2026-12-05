import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { legalDocs } from "@/content/legal";
import { PageHero, Prose } from "@/components/site/blocks";
import { Blocks } from "@/components/site/BlockRenderer";

// Known params are prerendered; a refresh after an Admin save may render on request.
export const instant = false;

export function generateStaticParams() {
  return legalDocs.map((d) => ({ doc: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }): Promise<Metadata> {
  const { doc } = await params;
  const d = legalDocs.find((x) => x.slug === doc);
  return d ? { title: d.title, description: d.description, alternates: { canonical: `/legal/${d.slug}` } } : {};
}

export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  const d = legalDocs.find((x) => x.slug === doc);
  if (!d) notFound();
  return (
    <>
      <PageHero eyebrow="Legal" title={d.title} crumbs={[{ href: `/legal/${d.slug}`, label: d.title }]} tone="mist" />
      <article className="mx-auto max-w-[860px] px-5 py-16 sm:px-8">
        <p role="note" className="mb-10 rounded-[20px] border-2 border-dashed border-danger/50 bg-danger-soft p-5 text-sm font-semibold text-danger">
          Draft: awaiting legal review. This document has not yet been approved by an advocate and should not be relied on.
        </p>
        <p className="mb-8 text-sm text-ink-soft">Last updated: {d.updated}</p>
        <Prose><Blocks body={d.body} /></Prose>
        <nav aria-label="Other legal documents" className="mt-14 border-t border-line pt-8">
          <p className="label text-ink-soft">Other legal documents</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {legalDocs.filter((x) => x.slug !== d.slug).map((x) => (
              <li key={x.slug}><Link href={`/legal/${x.slug}`} className="inline-flex min-h-10 items-center rounded-full bg-mist px-4 text-sm font-semibold ring-1 ring-line hover:bg-paper">{x.title}</Link></li>
            ))}
          </ul>
        </nav>
      </article>
    </>
  );
}
