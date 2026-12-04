import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { BookingWizard } from "./BookingWizard";
import { families, findService } from "@/config/services";
import { business, isBookable } from "@/config/business";
import { getSession } from "@/server/auth/session";
import { todayNairobi } from "@/lib/format";
import { SandboxNote } from "@/components/app/ui";

export const metadata: Metadata = { title: "Book a clean", robots: { index: false } };
export const instant = false;

export default async function BookPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await connection();
  const sp = await searchParams;
  // Quote-only, regulated or not-yet-launched services go to the quote flow, keeping their details.
  if (sp.service && !isBookable(sp.service)) {
    const qs = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]);
    redirect(`/quote?${qs}`);
  }
  const user = await getSession();
  const services = families.flatMap((f) => f.services.filter((s) => isBookable(s.slug)).map((s) => ({ value: s.slug, label: s.name, group: f.name })));
  const lead = typeof business.LEAD_TIME_DAYS === "number" ? business.LEAD_TIME_DAYS : 0;
  const svc = findService(sp.service);
  return (
    <section className="px-[var(--gutter)] pb-20 pt-[calc(64px+var(--gutter))]">
      <div className="mx-auto max-w-[1180px]">
        <header className="mb-10 mt-6 max-w-2xl">
          <p className="label text-ink-soft">Book a clean</p>
          <h1 className="display h2 mt-3">{svc ? svc.service.name : "Tell us about the space."}</h1>
          <p className="mt-4 text-ink-soft">Four short steps. We confirm your price and team before anything is charged.</p>
        </header>
        {!Array.isArray(business.LAUNCH_SERVICES) && (
          <div className="mb-6">
            <SandboxNote>{"{{LAUNCH_SERVICES}}"} is not set, so every non-specialist service is bookable in this preview. In production only launch services book instantly; others go to a quote.</SandboxNote>
          </div>
        )}
        <BookingWizard
          services={services}
          minDate={todayNairobi(lead)}
          signedIn={!!user}
          initial={{
            service: svc && isBookable(svc.service.slug) ? svc.service.slug : undefined,
            area: sp.area,
            property: sp.property,
            date: sp.date,
            flexible: sp.flexible === "on" || sp.flexible === "1",
            name: user?.name ?? undefined,
            phone: user?.phone ?? undefined,
            email: user?.email ?? undefined,
          }}
        />
      </div>
    </section>
  );
}
