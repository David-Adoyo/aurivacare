import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PhotoSlot } from "@/components/ui/PhotoSlot";
import { PortalLogin, StaffLogin } from "./LoginFlow";
import { eq } from "drizzle-orm";
import { DEMO_PHONES } from "@/server/db/seed";
import { getDb, schema } from "@/server/db";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };
export const instant = false;

// Public account types. Staff sign-in is not listed anywhere on the site:
// it is reached only from the admin link (/admin → /login?as=staff).
const TABS = [
  { as: "customer", label: "Customer", blurb: "Track bookings, accept quotes, pay invoices.", signup: { text: "New customer? Enter your number above to create your account, or start with a booking:", href: "/book", link: "Book a clean" } },
  { as: "partner", label: "Partner", blurb: "Opportunities, quotations and work orders.", signup: { text: "New cleaning company?", href: "/partners/register", link: "Register your company" } },
  { as: "employee", label: "Employee", blurb: "Your shifts, clock in and out, and your hours.", signup: { text: "Not on the team yet?", href: "/careers/vacancies", link: "See open roles" } },
  { as: "applicant", label: "Applicant", blurb: "Your applications, interviews and training.", signup: { text: "Not applied yet?", href: "/careers/vacancies", link: "See open roles and apply" } },
];

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await connection();
  const sp = await searchParams;
  const staff = sp.as === "staff";
  const as = staff ? "staff" : TABS.some((t) => t.as === sp.as) ? sp.as! : "customer";
  const next = sp.next ?? "";
  const tab = TABS.find((t) => t.as === as);
  // Demo phone numbers only where demo data exists (local and previews).
  const demo = process.env.APP_ENV !== "production" && !staff && (await (await getDb()).select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.isDemo, true)).limit(1)).length > 0;
  return (
    <section className="px-[var(--gutter)] pt-[calc(64px+var(--gutter))] pb-16">
      <div className="mx-auto grid max-w-[1280px] overflow-hidden rounded-[28px] bg-paper ring-1 ring-line lg:grid-cols-[1fr_1.1fr]">
        <div className="relative hidden min-h-[640px] bg-navy lg:block">
          <div className="absolute inset-0 opacity-75"><PhotoSlot slot="about" sizes="40vw" showLabel={false} /></div>
          <div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/40 to-transparent" />
          <div className="on-dark absolute inset-x-0 bottom-0 p-10 text-paper">
            <p className="label text-lime">AUVIRA</p>
            <p className="display mt-4 text-[2.4rem] leading-[1.05]">Professional cleaning.<br />Trusted people.<br />Better spaces.</p>
          </div>
        </div>
        <div className="p-6 sm:p-12">
          <h1 className="display text-[2.2rem] leading-tight">{staff ? "Staff sign in" : "Log in or sign up"}</h1>
          {staff ? (
            <p className="mt-4 text-sm text-ink-soft">AUVIRA team only. Password plus a second-step code sent to your work email.</p>
          ) : (
          <>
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
          <p className="mt-4 text-sm text-ink-soft">{tab!.blurb}</p>
          </>
          )}
          {sp.reason === "role" && <p role="alert" className="mt-4 rounded-[14px] bg-lime-soft px-4 py-3 text-sm">You are signed in, but not as {tab ? `${/^[aeiou]/i.test(tab.label) ? "an" : "a"} ${tab.label.toLowerCase()}` : "a member of staff"}. Log in with the right account to continue.</p>}
          {sp.reason === "mfa" && <p role="alert" className="mt-4 rounded-[14px] bg-lime-soft px-4 py-3 text-sm">Staff areas need two-step verification. Please sign in again.</p>}
          <div className="mt-8 max-w-md">{as === "staff" ? <StaffLogin key="staff" next={next} reset={sp.reset === "1"} /> : <PortalLogin key={as} as={as} next={next} />}</div>
          {tab && (
            <p className="mt-6 max-w-md text-sm text-ink-soft">
              {tab.signup.text} <Link href={tab.signup.href} className="font-semibold text-ink underline underline-offset-4">{tab.signup.link}</Link>.
            </p>
          )}

          {demo && (
            <details className="mt-10 max-w-md rounded-[14px] bg-mist p-4 text-sm">
              <summary className="cursor-pointer font-semibold">Preview accounts (demo data, not in production)</summary>
              <ul className="mt-3 grid gap-1 text-ink-soft">
                <li>Customer: <code>{DEMO_PHONES.customer}</code></li>
                <li>Verified partner: <code>{DEMO_PHONES.partner}</code></li>
                <li>Partner awaiting review: <code>{DEMO_PHONES.partner2}</code></li>
                <li>Applicant: <code>{DEMO_PHONES.applicant}</code></li>
              </ul>
            </details>
          )}
        </div>
      </div>
    </section>
  );
}
