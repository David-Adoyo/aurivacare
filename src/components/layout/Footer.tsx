import Link from "next/link";
import { cacheLife } from "next/cache";
import { families, serviceHref } from "@/config/services";
import { tokenString, whatsappHref } from "@/config/business";
import { T } from "@/components/ui/T";
import { Wordmark } from "@/components/ui/Wordmark";
import { ArrowUpRight, WhatsApp } from "@/components/ui/icons";

async function CurrentYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

const cols: { title: string; links: [string, string][] }[] = [
  {
    title: "Customers",
    links: [
      ["Book a clean", "/book"],
      ["Request a quote", "/quote"],
      ["Pricing", "/pricing"],
      ["Our promise", "/our-promise"],
      ["Help centre", "/help"],
      ["My account", "/account"],
    ],
  },
  {
    title: "Join AUVIRA",
    links: [
      ["Become a partner", "/partners"],
      ["Partner log in", "/partners/app"],
      ["Cleaning careers", "/careers"],
      ["Applicant log in", "/careers/app"],
    ],
  },
  {
    title: "Company",
    links: [
      ["About", "/about"],
      ["Trust & safety", "/trust-and-safety"],
      ["Guides", "/guides"],
      ["Contact", "/contact"],
      ["Areas we serve", "/locations"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["Terms", "/legal/terms"],
      ["Privacy", "/legal/privacy"],
      ["Cookies", "/legal/cookies"],
      ["Cancellation policy", "/legal/cancellation"],
    ],
  },
];

export function Footer() {
  const promiseSet = !!tokenString("RECLEAN_PROMISE");
  return (
    <footer className="px-[var(--gutter)] pb-[var(--gutter)]">
      <div className="relative overflow-hidden rounded-[28px] bg-lime text-ink">
        {/* Top band */}
        <div className="flex flex-col items-start justify-between gap-6 border-b border-ink/12 px-6 py-10 sm:px-10 md:flex-row md:items-center lg:px-16">
          <p className="display h3 max-w-xl">Need a hand choosing? Talk to us on WhatsApp.</p>
          <a href={whatsappHref("Hello AUVIRA, I need help choosing a service.")} className="btn btn-ink">
            <WhatsApp width={18} height={18} /> Talk to us on WhatsApp
          </a>
        </div>

        <div className="grid gap-12 px-6 py-14 sm:px-10 lg:grid-cols-[1.1fr_3fr] lg:px-16">
          <div>
            <Link href="/" aria-label="AUVIRA home" className="text-[1.6rem]">
              <Wordmark dot="bg-ink" />
            </Link>
            <p className="mt-5 max-w-xs text-[0.95rem] leading-relaxed">
              Professional cleaning. Trusted people. Better spaces.
            </p>
            <dl className="mt-8 grid gap-1 text-sm">
              <div className="flex gap-2"><dt className="font-semibold">Phone</dt><dd><T k="PHONE" /></dd></div>
              <div className="flex gap-2"><dt className="font-semibold">Email</dt><dd><T k="SUPPORT_EMAIL" /></dd></div>
              <div className="flex gap-2"><dt className="font-semibold">Hours</dt><dd><T k="SUPPORT_HOURS" /></dd></div>
              {tokenString("OFFICE_ADDRESS") && (
                <div className="flex gap-2"><dt className="font-semibold">Office</dt><dd>{tokenString("OFFICE_ADDRESS")}</dd></div>
              )}
            </dl>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 xl:grid-cols-5">
            <nav aria-label="Services">
              <h2 className="text-sm font-bold">Services</h2>
              <ul className="mt-4 grid gap-0.5 text-[0.9rem]">
                {families.map((f) => (
                  <li key={f.slug}>
                    <Link href={serviceHref(f.slug)} className="inline-flex min-h-8 items-center hover:underline">
                      {f.name}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/services" className="inline-flex min-h-8 items-center font-semibold hover:underline">
                    All services
                  </Link>
                </li>
              </ul>
            </nav>
            {cols.map((c) => (
              <nav key={c.title} aria-label={c.title}>
                <h2 className="text-sm font-bold">{c.title}</h2>
                <ul className="mt-4 grid gap-0.5 text-[0.9rem]">
                  {c.links
                    .filter(([, href]) => href !== "/our-promise" || promiseSet)
                    .map(([label, href]) => (
                      <li key={href}>
                        <Link href={href} className="inline-flex min-h-8 items-center hover:underline">
                          {label}
                        </Link>
                      </li>
                    ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        {/* Bottom row */}
        <div className="flex flex-col gap-4 border-t border-ink/12 px-6 py-6 text-[0.8rem] sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:px-16">
          <p>
            © <CurrentYear /> <T k="LEGAL_ENTITY" fallback="AUVIRA" /> · KRA PIN <T k="KRA_PIN" />
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <span className="inline-flex items-center gap-2">
              <span className="label !tracking-[0.12em]">Pay with</span>
              <span className="rounded-full bg-ink px-2.5 py-1 text-[0.7rem] font-bold tracking-wide text-lime">M-PESA</span>
            </span>
            {/* Social links render only for accounts that exist (none confirmed yet). */}
            <span className="inline-flex items-center gap-1.5">
              <span className="label !tracking-[0.12em]">Language</span>
              <span className="font-semibold">English</span>
              <span className="opacity-60">· Kiswahili soon</span>
            </span>
            <Link href="/contact" className="inline-flex items-center gap-1 font-semibold hover:underline">
              Contact <ArrowUpRight width={14} height={14} />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
