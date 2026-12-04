import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { PageHero } from "@/components/site/blocks";
import { openVacancies } from "@/server/services/recruitment";
import { formatDate, humanise } from "@/lib/format";
import { ArrowRight } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Open vacancies", description: "Current cleaning and property-care vacancies at AUVIRA CARE in Nairobi.", alternates: { canonical: "/careers/vacancies" } };

async function List() {
  await connection();
  const list = await openVacancies();
  if (!list.length)
    return (
      <div className="rounded-[28px] bg-mist p-10 text-center">
        <p className="display text-[1.8rem]">No openings right now.</p>
        <p className="mx-auto mt-3 max-w-[44ch] text-ink-soft">We list only real, approved roles. Please check back soon.</p>
      </div>
    );
  return (
    <ul className="grid gap-3">
      {list.map((v) => (
        <li key={v.id}>
          <Link href={`/careers/vacancies/${v.slug}`} className="group flex flex-wrap items-center justify-between gap-4 rounded-[28px] bg-mist p-6 hover:bg-lime-soft">
            <span>
              <span className="display block text-[1.5rem]">{v.title}</span>
              <span className="mt-1 block text-sm text-ink-soft">{humanise(v.employmentType.toLowerCase())} · {v.areas.join(", ") || "Nairobi"}{v.closesAt ? ` · closes ${formatDate(v.closesAt)}` : ""}</span>
            </span>
            <span className="grid size-12 place-items-center rounded-full bg-lime transition group-hover:translate-x-1"><ArrowRight /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Vacancies() {
  return (
    <>
      <PageHero eyebrow="Careers" title="Open vacancies" crumbs={[{ href: "/careers", label: "Careers" }, { href: "/careers/vacancies", label: "Vacancies" }]} tone="mist" />
      <section className="mx-auto max-w-[1100px] px-5 py-16 sm:px-8">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-[28px] bg-mist" />}>
          <List />
        </Suspense>
      </section>
    </>
  );
}
