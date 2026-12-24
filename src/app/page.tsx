import type { Metadata } from "next";
import { PromiseDisclaimer } from "@/components/site/PromiseDisclaimer";
import Link from "next/link";
import { families, popular, serviceHref, findFamily } from "@/config/services";
import { getBusiness } from "@/server/business";
import { isProduction } from "@/config/business";
import { BookingPanel } from "@/components/home/BookingPanel";
import { StandardsCircles } from "@/components/home/StandardsCircles";
import { Notch } from "@/components/ui/Notch";
import { PhotoSlot } from "@/components/ui/PhotoSlot";
import { T } from "@/components/ui/T";
import { ArrowRight, ArrowUpRight, Plus, Receipt, Shield, Wallet, WhatsApp } from "@/components/ui/icons";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/* Homepage: header → 1 Hero → 2 Services → 3 Standards → 4 Ecosystem → footer. */
export default function HomePage() {
  return (
    <>
      <Hero />
      <Services />
      <Standards />
      <Ecosystem />
    </>
  );
}

const inner = "mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-[clamp(32px,6vw,112px)]";
const panel = "mx-auto w-full max-w-[1520px]";

function Intro({ id, title, children }: { id: string; title: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={`${inner} grid gap-6 md:grid-cols-2 md:gap-12`} data-reveal>
      <h2 id={id} className="display h2 max-w-[14ch]">
        {title}
      </h2>
      <div className="max-w-[46ch] self-end text-[1.02rem] leading-relaxed text-ink-soft md:pt-3">{children}</div>
    </div>
  );
}

/* ───────────────────────── 1 · Hero, booking and pathways ───────────────────────── */

async function Hero() {
  const b = await getBusiness();
  const pathways = [
    { href: "/business", title: "For Property & Business Managers", line: "Scheduled and multi-site cleaning with one invoice." },
    { href: "/partners", title: "For Cleaning Companies", line: "Access vetted contract opportunities." },
    { href: "/careers", title: "For Cleaning Professionals", line: "Apply to join the AUVIRA team." },
  ];
  const promise = b.str("RECLEAN_PROMISE_SHORT");
  const trust = [
    { icon: <Shield width={18} height={18} />, label: "Vetted, ID-verified cleaners", href: "/trust-and-safety" },
    { icon: <Wallet width={18} height={18} />, label: "Pay securely with M-Pesa" },
    { icon: <Receipt width={18} height={18} />, label: "eTIMS invoices for businesses", href: "/business" },
    ...(promise ? [{ icon: <ArrowUpRight width={18} height={18} />, label: promise, href: "/our-promise" }] : []),
  ];

  return (
    <section aria-labelledby="hero-title" className="px-[var(--gutter)] pt-[var(--gutter)]">
      <div className="on-dark relative isolate overflow-hidden rounded-[28px] lg:rounded-br-none bg-navy text-paper lg:min-h-[max(680px,calc(100svh-2*var(--gutter)))]">
        <PhotoSlot slot="hero" priority sizes="100vw" labelClassName="right-6 top-24 hidden lg:block" />
        {/* legibility scrim for real photography */}
        <div aria-hidden className="absolute inset-0 -z-0 bg-[linear-gradient(90deg,rgb(10_18_30/0.72)_0%,rgb(10_18_30/0.35)_45%,transparent_75%)]" />

        <div className="relative grid gap-8 px-4 pb-4 pt-[96px] sm:px-8 lg:min-h-[inherit] lg:grid-cols-12 lg:gap-6 lg:px-[clamp(32px,4vw,64px)] lg:pb-[120px] lg:pt-[104px]">
          <div className="px-1 lg:col-span-6 lg:self-center">
            <p className="label text-lime">Cleaning &amp; property care · Nairobi</p>
            <h1 id="hero-title" className="display h1 mt-5 text-lime">
              A better standard of clean. <span className="block">For every kind of space.</span>
            </h1>
            <p className="mt-6 max-w-[44ch] text-[0.98rem] leading-relaxed text-paper/85 sm:text-[1.05rem]">
              From beautifully kept homes to offices, gardens and post-construction handovers, AUVIRA brings vetted
              cleaning teams to your door. Book in minutes or request a project quote.
            </p>
            <p className="mt-8 hidden items-center gap-3 text-[0.8rem] text-paper/75 lg:flex">
              <span>Tell us what you need</span>
              <ArrowRight width={14} height={14} className="text-lime" />
              <span>Get a price or tailored quote</span>
              <ArrowRight width={14} height={14} className="text-lime" />
              <span>Pay by M-Pesa once confirmed</span>
            </p>
          </div>

          <div className="lg:col-span-5 lg:col-start-8 lg:self-center">
            <BookingPanel bookable={b.bookableSlugs()} areas={b.areas()} leadDays={b.leadDays()} preview={!isProduction} off={families.flatMap((f) => [f.slug, ...f.services.map((x) => x.slug)]).filter((slug) => (findFamily(slug) ? !b.familyOn(slug) : !b.serviceOn(slug)))} />
          </div>
        </div>

        {/* Pathways — glass pills along the bottom edge (desktop) */}
        <nav aria-label="Other ways to work with AUVIRA" className="absolute inset-x-0 bottom-0 hidden pb-6 pl-[clamp(32px,4vw,64px)] pr-[132px] lg:block">
          <ul className="grid grid-cols-3 gap-3">
            {pathways.map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="glass group flex min-h-[68px] items-center justify-between gap-4 rounded-[20px] px-5 py-3 transition-colors hover:bg-lime/25">
                  <span>
                    <span className="flex items-center gap-2.5 font-semibold text-paper">
                      <span aria-hidden className="size-2 rounded-full bg-lime" /> {p.title}
                    </span>
                    <span className="mt-0.5 block pl-[18px] text-[0.8rem] text-paper/70">{p.line}</span>
                  </span>
                  <ArrowRight width={16} height={16} className="shrink-0 text-lime transition group-hover:translate-x-1" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Signature notch with a round "Book" button */}
        <div className="hidden lg:block">
          <Notch size={116} radius={28}>
            <Link
              href="/book"
              aria-label="Book a clean"
              className="group grid size-[92px] place-items-center rounded-full bg-lime text-ink transition-transform duration-300 hover:scale-105"
            >
              <span className="flex flex-col items-center text-[0.7rem] font-bold uppercase tracking-[0.14em]">
                <ArrowUpRight width={22} height={22} className="mb-0.5 transition group-hover:rotate-45" />
                Book
              </span>
            </Link>
          </Notch>
        </div>
      </div>

      {/* Mobile: shorter image under the panel */}
      <div className="relative mt-[var(--gutter)] aspect-[16/10] overflow-hidden rounded-[28px] lg:hidden">
        <PhotoSlot slot="hero-mobile" sizes="100vw" />
      </div>

      {/* Trust strip — feature statements only, never numbers */}
      <ul aria-label="Why AUVIRA" className={`${inner} mt-6 grid gap-x-8 gap-y-1 py-2 sm:grid-cols-2 lg:mt-8 lg:flex lg:justify-center lg:gap-x-12`}>
        {trust.map((t) => {
          const body = (
            <>
              <span className="grid size-9 place-items-center rounded-full bg-lime text-ink">{t.icon}</span>
              <span className="text-[0.9rem] font-semibold">{t.label}</span>
            </>
          );
          return (
            <li key={t.label}>
              {t.href ? (
                <Link href={t.href} className="flex min-h-12 items-center gap-3 underline-offset-4 hover:underline">
                  {body}
                </Link>
              ) : (
                <span className="flex min-h-12 items-center gap-3">{body}</span>
              )}
            </li>
          );
        })}
      </ul>

      {/* Mobile pathways */}
      <nav aria-label="Other ways to work with AUVIRA" className="mt-4 grid gap-2 lg:hidden">
        {pathways.map((p) => (
          <Link key={p.href} href={p.href} className="flex min-h-[68px] items-center justify-between gap-4 rounded-[20px] bg-mist px-5 py-3">
            <span>
              <span className="block font-semibold">{p.title}</span>
              <span className="block text-[0.82rem] text-ink-soft">{p.line}</span>
            </span>
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-lime">
              <ArrowRight width={16} height={16} />
            </span>
          </Link>
        ))}
      </nav>
      <div id="hero-end" aria-hidden className="h-px" />
    </section>
  );
}

/* ───────────────────────── 2 · Explore our services ───────────────────────── */

async function Services() {
  const b = await getBusiness();
  return (
    <section aria-labelledby="services-title" className="pt-24 lg:pt-40">
      <Intro id="services-title" title="Every kind of clean, handled properly.">
        <p>Choose a service family to see what&rsquo;s included, how pricing works and how to book.</p>
        <Link href="/services" className="dot-link mt-5 text-ink">
          <span>View all services</span>
        </Link>
      </Intro>

      <div className={`${panel} mt-12 lg:mt-16 lg:px-[var(--gutter)]`}>
        <ul className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-[var(--gutter)] pb-2 md:grid md:grid-cols-2 md:overflow-visible md:px-[var(--gutter)] lg:grid-cols-4 lg:px-0">
          {b.liveFamilies().map((f, i, all) => (
            <li key={f.slug} className="w-[78%] shrink-0 snap-start sm:w-[46%] md:w-auto" data-reveal style={{ transitionDelay: `${(i % 4) * 70}ms` }}>
              <Link href={serviceHref(f.slug)} className="group relative flex h-full flex-col rounded-[28px] rounded-br-none bg-mist p-3 transition-colors hover:bg-sage-soft">
                <div className="relative aspect-[4/5] overflow-hidden rounded-[20px]">
                  <PhotoSlot slot={f.image} sizes="(min-width:1024px) 25vw, (min-width:768px) 50vw, 80vw" className="transition-transform duration-700 group-hover:scale-[1.03]" labelClassName="left-3 bottom-3" />
                </div>
                <div className="flex flex-1 flex-col px-3 pb-20 pt-5">
                  <span className="label text-ink-soft">{String(i + 1).padStart(2, "0")} / {String(all.length).padStart(2, "0")}</span>
                  <h3 className="display h3 mt-3">{f.name}</h3>
                  <p className="mt-2 max-w-[30ch] text-[0.9rem] leading-snug text-ink-soft">{f.short}</p>
                </div>
                <span className="absolute bottom-6 left-6 text-[0.8rem] font-semibold underline-offset-4 group-hover:underline">Explore</span>
                <Notch size={64} radius={20}>
                  <span aria-hidden className="grid size-3 place-items-center rounded-full bg-lime transition-all duration-300 group-hover:size-11">
                    <ArrowRight width={16} height={16} className="opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  </span>
                </Notch>
              </Link>
            </li>
          ))}
          <li className="w-[60%] shrink-0 snap-start md:hidden">
            <Link href="/services" className="flex h-full min-h-80 flex-col justify-between rounded-[28px] bg-lime p-6">
              <span className="label">All services</span>
              <span className="display h3">View every service</span>
              <span className="grid size-12 place-items-center rounded-full bg-ink text-lime">
                <ArrowRight />
              </span>
            </Link>
          </li>
        </ul>
        <p className="mt-3 flex items-center gap-2 px-[var(--gutter)] text-[0.78rem] text-ink-soft md:hidden" aria-hidden>
          <span className="h-px w-8 bg-ink-soft/50" /> Swipe to see them all
        </p>
      </div>

      <div className={`${inner} mt-12`} data-reveal>
        <p className="label text-ink-soft">Popular right now</p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {popular.filter((p) => b.serviceOn(p.slug)).map((p) => (
            <li key={p.slug}>
              <Link href={serviceHref(p.family, p.slug)} className="group flex min-h-12 items-center gap-3 rounded-full bg-paper py-1.5 pl-1.5 pr-5 text-[0.9rem] font-medium ring-1 ring-line transition hover:ring-ink">
                <span aria-hidden className="grid size-9 place-items-center rounded-full bg-mist transition-colors group-hover:bg-lime">
                  <ArrowRight width={14} height={14} />
                </span>
                {p.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ───────────────────────── 3 · One standard (trust) ───────────────────────── */

function Standards() {
  return (
    <section aria-labelledby="standards-title" className="px-[var(--gutter)] pt-24 lg:pt-40">
      <div className={`${panel} rounded-[28px] bg-sage`}>
        <div className="grid gap-12 px-6 py-16 sm:px-10 lg:grid-cols-2 lg:gap-16 lg:px-[clamp(40px,7vw,128px)] lg:py-28">
          <div className="lg:sticky lg:top-[calc(50vh-180px)] lg:self-start" data-reveal>
            <p className="label">Our standard</p>
            <h2 id="standards-title" className="display h2 mt-5 max-w-[13ch]">
              One standard, held on every job.
            </h2>
            <p className="mt-6 max-w-[46ch] text-[1.02rem] leading-relaxed">
              Every AUVIRA cleaner is identity-checked and trained. Every partner company is verified before receiving
              work. We follow safe chemical handling and lawful waste disposal, and we refer hazardous work to licensed
              specialists.
            </p>
            <Link href="/trust-and-safety" className="dot-link mt-6">
              <span>How we vet and train</span>
            </Link>
          </div>
          <StandardsCircles />
        </div>
      </div>

      <div className={`${inner} mt-16 lg:mt-24`} data-reveal>
        <Link
          href="/quote"
          className="group mx-auto flex min-h-[76px] max-w-[760px] items-center justify-between gap-6 rounded-full bg-lime py-3 pl-8 pr-3 transition-colors hover:bg-lime-deep sm:min-h-[92px] sm:pl-10"
        >
          <span>
            <span className="display block text-[clamp(1.3rem,1rem+1.2vw,2rem)] leading-tight">Request a project quote</span>
            <span className="hidden text-[0.85rem] text-ink/70 sm:block">Commercial, construction, debris and specialist work.</span>
          </span>
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-ink text-lime transition-transform group-hover:rotate-[-45deg] sm:size-[68px]">
            <ArrowRight width={22} height={22} />
          </span>
        </Link>
      </div>
    </section>
  );
}

/* ───────────────────────── 4 · The AUVIRA ecosystem ───────────────────────── */

const audiences = [
  {
    key: "customers",
    title: "Customers",
    promise: "Find the right cleaning team for your property.",
    bullets: [
      "Book homes and offices in minutes",
      "Request quotes for large or specialist projects",
      "Pay by M-Pesa once confirmed",
      "Track every job and invoice in one place",
      "Review every completed service",
    ],
    cta: { label: "Find a Cleaning Service", href: "/book" },
    primary: true,
  },
  {
    key: "companies",
    title: "Cleaning Companies",
    promise: "Grow your business with vetted contract opportunities.",
    bullets: [
      "Register and get verified",
      "See jobs that match your services and areas",
      "Submit structured quotes",
      "Manage contracts, teams and evidence",
      "Track invoices and payouts",
    ],
    cta: { label: "Become a Cleaning Partner", href: "/partners" },
  },
  {
    key: "professionals",
    title: "Cleaning Professionals",
    promise: "Build a rewarding career in professional cleaning.",
    bullets: ["Browse open vacancies", "Apply on your phone in minutes", "Get screened, trained and equipped", "Access approved shifts and work"],
    cta: { label: "Explore Cleaning Careers", href: "/careers" },
  },
];

async function Ecosystem() {
  const b = await getBusiness();
  const promiseSet = !!b.str("RECLEAN_PROMISE");
  const faqs: { q: string; a: React.ReactNode }[] = [
    {
      q: "Which areas do you cover?",
      a: (
        <>
          We currently serve <T k="SERVICE_AREAS" fallback="selected areas of Nairobi" />.{" "}
          <Link href="/locations" className="font-semibold underline underline-offset-4">See areas we serve</Link>.
        </>
      ),
    },
    {
      q: "How is the price worked out?",
      a: (
        <>
          Price depends on the service, the size and condition of the space, how often you need us and any add-ons.
          Regular home cleans show an indicative price as you book; larger projects get a tailored quote.{" "}
          <Link href="/pricing" className="font-semibold underline underline-offset-4">How pricing works</Link>.
        </>
      ),
    },
    { q: "Do I need to provide cleaning supplies?", a: <T k="SUPPLIES_POLICY" /> },
    {
      q: "What if I'm not happy with the clean?",
      a: promiseSet ? (
        <>
          <T k="RECLEAN_PROMISE" />{" "}
          <Link href="/our-promise" className="font-semibold underline underline-offset-4">Read our promise</Link>.
          <PromiseDisclaimer compact className="mt-4" />
        </>
      ) : (
        <>
          <T k="RECLEAN_PROMISE" fallback="Tell our support team and we will review it with you." />{" "}
          <Link href="/contact" className="font-semibold underline underline-offset-4">Contact us</Link>.
        </>
      ),
    },
  ];

  return (
    <section aria-labelledby="eco-title" className="pt-24 lg:pt-40">
      <Intro id="eco-title" title="One standard. Three ways to work with AUVIRA.">
        <p>Customers, partner companies and cleaning professionals each have their own account, agreement and dashboard.</p>
      </Intro>

      <ul className={`${panel} mt-12 grid gap-3 px-[var(--gutter)] lg:mt-16 lg:grid-cols-3`}>
        {audiences.map((a, i) => (
          <li
            key={a.key}
            data-reveal
            style={{ transitionDelay: `${i * 90}ms` }}
            className={`relative flex flex-col overflow-hidden rounded-[28px] p-7 sm:p-9 ${
              a.primary ? "on-dark grain bg-navy text-paper" : "bg-paper ring-1 ring-navy/25"
            }`}
          >
            <p className={`label ${a.primary ? "text-lime" : "text-ink-soft"}`}>0{i + 1}</p>
            <h3 className={`display mt-4 text-[clamp(1.9rem,1.4rem+1.4vw,2.6rem)] leading-[1.05] ${a.primary ? "text-lime" : ""}`}>{a.title}</h3>
            <p className={`mt-3 text-[1rem] ${a.primary ? "text-paper/85" : "text-ink-soft"}`}>{a.promise}</p>
            <ul className="mt-8 grid gap-3 border-t pt-6 text-[0.95rem] border-current/15">
              {a.bullets.map((b) => (
                <li key={b} className="flex gap-3">
                  <span aria-hidden className={`mt-[0.55em] size-2 shrink-0 rounded-full ${a.primary ? "bg-lime" : "bg-navy"}`} />
                  {b}
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-10">
              <Link href={a.cta.href} className={`btn w-full justify-between ${a.primary ? "btn-lime" : "btn-ink"}`}>
                {a.cta.label} <ArrowRight width={18} height={18} />
              </Link>
            </div>
          </li>
        ))}
      </ul>

      {/* FAQ — exactly four, native <details> */}
      <div className={`${inner} mt-24 grid gap-10 lg:mt-36 lg:grid-cols-2 lg:gap-12`}>
        <div data-reveal>
          <h2 className="display h2 max-w-[12ch]">Questions, answered.</h2>
          <Link href="/help" className="dot-link mt-6">
            <span>More answers in the Help Centre</span>
          </Link>
        </div>
        <div className="border-t border-ink/15" data-reveal>
          {faqs.map((f) => (
            <details key={f.q} className="group border-b border-ink/15">
              <summary className="flex min-h-[76px] cursor-pointer list-none items-center justify-between gap-6 py-4 [&::-webkit-details-marker]:hidden">
                <span className="display text-[clamp(1.2rem,1rem+0.6vw,1.5rem)] leading-snug">{f.q}</span>
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-mist transition-[background-color,transform] duration-300 group-open:rotate-45 group-open:bg-lime">
                  <Plus width={18} height={18} />
                </span>
              </summary>
              <div className="max-w-[56ch] pb-7 pr-14 text-[0.98rem] leading-relaxed text-ink-soft">{f.a}</div>
            </details>
          ))}
        </div>
      </div>

      {/* Closing CTA — lime block with a circle cut out */}
      <div className="px-[var(--gutter)] pb-[var(--gutter)] pt-24 lg:pt-36">
        <div className={`${panel} relative overflow-hidden rounded-[28px] rounded-tr-[clamp(120px,22vw,360px)] bg-lime`} data-reveal>
          <div className="grid items-center gap-10 px-7 py-16 sm:px-12 lg:grid-cols-[1.15fr_1fr] lg:px-[clamp(40px,7vw,128px)] lg:py-28">
            <div>
              <h2 className="display h2 max-w-[12ch]">Ready for a better standard of clean?</h2>
              <div className="mt-10 flex flex-wrap gap-3">
                <Link href="/book" className="btn btn-ink h-14 !px-7">
                  Book a Clean <ArrowRight width={18} height={18} />
                </Link>
                <a href={b.whatsappHref("Hello AUVIRA, I'd like to book a clean.")} className="btn btn-ghost h-14 !px-7 hover:!bg-ink/5">
                  <WhatsApp width={18} height={18} /> Talk to us on WhatsApp
                </a>
              </div>
            </div>
            <Link
              href="/book"
              aria-label="Book a clean"
              className="group relative mx-auto grid aspect-square w-[min(100%,440px)] place-items-center rounded-full bg-paper transition-transform duration-500 hover:scale-[1.02]"
            >
              <span className="flex flex-col items-center gap-4 text-center">
                <span className="grid size-16 place-items-center rounded-full bg-lime transition-transform duration-500 group-hover:rotate-[-45deg]">
                  <ArrowRight width={24} height={24} />
                </span>
                <span className="display text-[clamp(1.6rem,1.2rem+1.2vw,2.4rem)]">Book a Clean</span>
                <span className="label text-ink-soft">No account needed</span>
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
