import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PhotoSlot } from "@/components/ui/PhotoSlot";
import { PortalLogin, StaffLogin } from "./LoginFlow";
import { DEMO_PASSWORD, DEMO_PHONES, DEMO_STAFF } from "@/server/db/seed";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };
export const instant = false;

const TABS = [
  { as: "customer", label: "Customer", blurb: "Track bookings, accept quotes, pay invoices." },
  { as: "partner", label: "Partner", blurb: "Opportunities, quotations and work orders." },
  { as: "applicant", label: "Applicant", blurb: "Your applications, interviews and training." },
  { as: "staff", label: "Staff", blurb: "AUVIRA CARE team. Password plus a second-step code." },
];

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await connection();
  const sp = await searchParams;
  const as = TABS.some((t) => t.as === sp.as) ? sp.as! : "customer";
  const next = sp.next ?? "";
  const tab = TABS.find((t) => t.as === as)!;
  const demo = process.env.APP_ENV !== "production";
  return (
    <section className="px-[var(--gutter)] pt-[calc(64px+var(--gutter))] pb-16">
      <div className="mx-auto grid max-w-[1280px] overflow-hidden rounded-[28px] bg-paper ring-1 ring-line lg:grid-cols-[1fr_1.1fr]">
        <div className="relative hidden min-h-[640px] bg-navy lg:block">
          <div className="absolute inset-0 opacity-75"><PhotoSlot slot="about" sizes="40vw" showLabel={false} /></div>
          <div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/40 to-transparent" />
          <div className="on-dark absolute inset-x-0 bottom-0 p-10 text-paper">
            <p className="label text-lime">AUVIRA CARE</p>
            <p className="display mt-4 text-[2.4rem] leading-[1.05]">Professional cleaning.<br />Trusted people.<br />Better spaces.</p>
          </div>
        </div>
        <div className="p-6 sm:p-12">
          <h1 className="display text-[2.2rem] leading-tight">Log in</h1>
          <nav aria-label="Account type" className="mt-6 flex flex-wrap gap-2">
            {TABS.map((t) => (
              <Link
                key={t.as}
                href={`/login?as=${t.as}${next ? `&next=${encodeURIComponent(next)}` : ""}`}
                aria-current={t.as === as ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold ring-1 ring-inset transition-colors ${t.as === as ? "bg-navy text-paper ring-navy" : "ring-line hover:bg-mist"}`}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <p className="mt-4 text-sm text-ink-soft">{tab.blurb}</p>
          {sp.reason === "role" && <p role="alert" className="mt-4 rounded-[14px] bg-lime-soft px-4 py-3 text-sm">You are signed in, but not as a {tab.label.toLowerCase()}. Log in with the right account to continue.</p>}
          {sp.reason === "mfa" && <p role="alert" className="mt-4 rounded-[14px] bg-lime-soft px-4 py-3 text-sm">Staff areas need two-step verification. Please sign in again.</p>}
          <div className="mt-8 max-w-md">{as === "staff" ? <StaffLogin key="staff" next={next} /> : <PortalLogin key={as} as={as} next={next} />}</div>

          {demo && (
            <details className="mt-10 max-w-md rounded-[14px] bg-mist p-4 text-sm">
              <summary className="cursor-pointer font-semibold">Preview accounts (demo data, not in production)</summary>
              <ul className="mt-3 grid gap-1 text-ink-soft">
                <li>Customer: <code>{DEMO_PHONES.customer}</code></li>
                <li>Verified partner: <code>{DEMO_PHONES.partner}</code></li>
                <li>Partner awaiting review: <code>{DEMO_PHONES.partner2}</code></li>
                <li>Applicant: <code>{DEMO_PHONES.applicant}</code></li>
              </ul>
              <p className="mt-3 font-semibold">Staff (password <code>{DEMO_PASSWORD}</code>)</p>
              <ul className="mt-1 grid gap-1 text-ink-soft">
                {DEMO_STAFF.map((s) => (
                  <li key={s.email}><code>{s.email}</code> · {s.role.replace("_", " ")}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
    </section>
  );
}
