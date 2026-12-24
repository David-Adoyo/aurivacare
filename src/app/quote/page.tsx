import type { Metadata } from "next";
import { connection } from "next/server";
import { QuoteForm } from "./QuoteForm";
import { findService } from "@/config/services";
import { getSession } from "@/server/auth/session";
import { getBusiness } from "@/server/business";

export const metadata: Metadata = { title: "Request a quote", robots: { index: false } };
export const instant = false;

export default async function QuotePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await connection();
  const sp = await searchParams;
  const user = await getSession();
  const b = await getBusiness();
  const found = findService(sp.service);
  const svc = found && b.serviceOn(found.service.slug) ? found : null;
  const services = b.liveFamilies().flatMap((f) => f.services.map((s) => ({ value: s.slug, label: `${s.name} · ${f.name}` })));
  return (
    <section className="px-[var(--gutter)] pb-20 pt-[calc(64px+var(--gutter))]">
      <div className="mx-auto max-w-[1180px]">
        <header className="mb-10 mt-6 max-w-2xl">
          <p className="label text-ink-soft">Request a quote</p>
          <h1 className="display h2 mt-3">{svc ? `${svc.service.name}, priced properly.` : "Projects, contracts and specialist work."}</h1>
          <p className="mt-4 text-ink-soft">
            {svc?.service.regulated
              ? "Fumigation and pest control are carried out only by licensed specialists. We arrange the referral and stay accountable for the job."
              : "Tell us about the site. A project lead reviews the scope and comes back with a written quote."}
          </p>
        </header>
        <QuoteForm
          services={services}
          signedIn={!!user}
          initial={{ ...sp, service: svc?.service.slug, name: user?.name ?? undefined, phone: user?.phone ?? undefined, email: user?.email ?? undefined }}
        />
      </div>
    </section>
  );
}
