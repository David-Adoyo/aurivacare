"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { families, serviceHref } from "@/config/services";
import { logout } from "@/server/actions/auth";
import { Wordmark } from "@/components/ui/Wordmark";
import { ArrowRight, ArrowUpRight, Chevron, Close, Menu, Phone, WhatsApp } from "@/components/ui/icons";

const nav = [
  { href: "/business", label: "For Business" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/partners", label: "Partners" },
  { href: "/careers", label: "Careers" },
];

// Staff sign-in is deliberately not listed; the team uses the admin link.
const logins = [
  { href: "/login?as=customer", label: "Customer", hint: "Bookings, quotes, invoices" },
  { href: "/login?as=partner", label: "Partner", hint: "Opportunities and contracts" },
  { href: "/login?as=applicant", label: "Applicant", hint: "Application status" },
];
const signups = [
  { href: "/book", label: "Book a clean", hint: "Creates your customer account" },
  { href: "/partners/register", label: "Register your company", hint: "Join the partner network" },
  { href: "/careers/vacancies", label: "Apply for a job", hint: "Cleaning careers" },
];

type Me = { name: string | null; portals: { href: string; label: string }[] } | null;

/** Signed-in state for the header. Fetched client-side so marketing pages stay static. */
function useMe(pathname: string): Me {
  const [me, setMe] = useState<Me>(null);
  useEffect(() => {
    let live = true;
    fetch("/api/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((d: { user: Me }) => live && setMe(d.user))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [pathname]);
  return me;
}

export function Header({ whatsapp, phone, live }: { whatsapp: string; phone: string; live: string[] }) {
  const shown = families.filter((f) => live.includes(f.slug));
  const pathname = usePathname();
  const me = useMe(pathname);
  const overlay = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState(false);
  const [login, setLogin] = useState(false);
  const [sheet, setSheet] = useState(false);
  const megaRef = useRef<HTMLDivElement>(null);
  const loginRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // close everything on navigation (state adjusted during render, not in an effect)
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMega(false);
    setLogin(false);
    setSheet(false);
  }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMega(false);
        setLogin(false);
        setSheet(false);
      }
    };
    const click = (e: MouseEvent) => {
      const t = e.target as Node;
      if (megaRef.current && !megaRef.current.contains(t)) setMega(false);
      if (loginRef.current && !loginRef.current.contains(t)) setLogin(false);
    };
    document.addEventListener("keydown", key);
    document.addEventListener("mousedown", click);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("mousedown", click);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = sheet ? "hidden" : "";
  }, [sheet]);

  const light = overlay && !scrolled && !mega; // light text over the dark hero
  const solid = !overlay || scrolled || mega;

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-lime focus:px-4 focus:py-2">
        Skip to content
      </a>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,height,color] duration-300 ${
          solid ? "bg-paper/92 shadow-[0_1px_0_var(--color-line)] backdrop-blur-xl text-ink" : "text-paper on-dark"
        }`}
        style={{ paddingInline: "calc(var(--gutter) + clamp(12px, 2vw, 28px))", paddingTop: solid ? 0 : "var(--gutter)" }}
      >
        <div className={`relative mx-auto flex max-w-[1680px] items-center gap-3 whitespace-nowrap xl:gap-6 transition-[height] duration-300 ${solid ? "h-16" : "h-[76px]"}`}>
          <Link href="/" aria-label="AUVIRA home" className="flex min-h-11 shrink-0 items-center text-[1.05rem]">
            <Wordmark tone={light ? "light" : "dark"} />
          </Link>

          {/* Desktop navigation */}
          <nav aria-label="Main" className="ml-2 hidden items-center gap-0 lg:flex xl:ml-6 xl:gap-1">
            <div ref={megaRef}>
              <button
                type="button"
                aria-expanded={mega}
                aria-controls="mega-menu"
                onClick={() => setMega((v) => !v)}
                className={`flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[0.9rem] xl:px-4 font-medium transition-colors ${
                  light ? "hover:bg-white/10" : "hover:bg-mist"
                } ${mega ? "bg-mist" : ""}`}
              >
                Services <Chevron width={16} height={16} className={`transition-transform ${mega ? "rotate-180" : ""}`} />
              </button>
              {mega && <MegaMenu fams={shown} />}
            </div>
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`flex min-h-11 items-center rounded-full px-3 text-[0.9rem] xl:px-4 font-medium transition-colors ${
                  light ? "hover:bg-white/10" : "hover:bg-mist"
                } ${pathname.startsWith(n.href) ? "underline underline-offset-8" : ""}`}
              >
                {n.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <a
              href={whatsapp}
              aria-label="Chat with AUVIRA on WhatsApp"
              className={`hidden size-11 place-items-center rounded-full transition-colors lg:grid ${light ? "hover:bg-white/10" : "hover:bg-mist"}`}
            >
              <WhatsApp />
            </a>
            <div ref={loginRef} className="relative hidden lg:block">
              <button
                type="button"
                aria-expanded={login}
                aria-haspopup="true"
                onClick={() => setLogin((v) => !v)}
                className={`flex min-h-11 items-center gap-2 rounded-full px-3 text-[0.9rem] xl:px-4 font-medium transition-colors ${light ? "hover:bg-white/10" : "hover:bg-mist"}`}
              >
                {me ? (
                  <>
                    <span aria-hidden className="grid size-7 place-items-center rounded-full bg-lime text-xs font-bold text-ink">
                      {(me.name ?? "A").charAt(0).toUpperCase()}
                    </span>
                    Account
                  </>
                ) : (
                  "Log in"
                )}
              </button>
              {login && me && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-72 rounded-[20px] bg-paper p-2 text-ink shadow-[var(--shadow-lift)] ring-1 ring-line">
                  <p className="label px-3 pt-2 pb-1 text-ink-soft">{me.name ? `Signed in as ${me.name}` : "Signed in"}</p>
                  {me.portals.map((l) => (
                    <Link key={l.href} href={l.href} onClick={() => setLogin(false)} className="group flex min-h-11 items-center justify-between rounded-[14px] px-3 py-2.5 font-semibold hover:bg-mist">
                      {l.label}
                      <ArrowRight width={16} height={16} className="opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </Link>
                  ))}
                  <form action={logout} className="mt-1 border-t border-line pt-1">
                    <button className="flex min-h-11 w-full items-center rounded-[14px] px-3 text-left text-sm font-semibold text-ink-soft hover:bg-mist hover:text-ink">Sign out</button>
                  </form>
                </div>
              )}
              {login && !me && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-72 rounded-[20px] bg-paper p-2 text-ink shadow-[var(--shadow-lift)] ring-1 ring-line">
                  {([["Log in as", logins], ["New here? Sign up", signups]] as const).map(([title, items], g) => (
                    <div key={title} className={g ? "mt-1 border-t border-line pt-1" : ""}>
                      <p className="label px-3 pt-2 pb-1 text-ink-soft">{title}</p>
                      {items.map((l) => (
                        <Link key={l.href} href={l.href} onClick={() => setLogin(false)} className="group flex items-center justify-between rounded-[14px] px-3 py-2 hover:bg-mist">
                          <span>
                            <span className="block font-semibold">{l.label}</span>
                            <span className="block text-sm text-ink-soft">{l.hint}</span>
                          </span>
                          <ArrowRight width={16} height={16} className="opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                        </Link>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <Link href="/book" className="btn btn-lime hidden !min-h-11 lg:inline-flex">
              Book a Clean
            </Link>

            {/* Mobile */}
            <Link href="/book" className="btn btn-lime !min-h-11 !px-5 text-sm lg:hidden">
              Book
            </Link>
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={sheet}
              aria-controls="mobile-menu"
              onClick={() => setSheet(true)}
              className={`grid size-11 place-items-center rounded-full lg:hidden ${light ? "glass" : "bg-mist"}`}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>

      {sheet && <MobileSheet onClose={() => setSheet(false)} whatsapp={whatsapp} phone={phone} me={me} fams={shown} />}
    </>
  );
}

function MegaMenu({ fams }: { fams: typeof families }) {
  return (
    <div
      id="mega-menu"
      className="absolute left-1/2 top-[calc(100%+10px)] grid w-[min(1040px,100%)] -translate-x-1/2 whitespace-normal grid-cols-[1fr_1fr_280px] gap-2 rounded-[28px] bg-paper p-3 text-ink shadow-[var(--shadow-lift)] ring-1 ring-line"
    >
      {[fams.slice(0, Math.ceil(fams.length / 2)), fams.slice(Math.ceil(fams.length / 2))].map((col, i) => (
        <div key={i} className="grid gap-1 p-3">
          {col.map((f) => (
            <div key={f.slug} className="rounded-[14px] p-3 transition-colors hover:bg-mist">
              <Link href={serviceHref(f.slug)} className="group flex items-center gap-2 font-semibold">
                {f.name}
                <ArrowRight width={14} height={14} className="opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
              </Link>
              <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-soft">
                {f.services.slice(0, 4).map((s) => (
                  <li key={s.slug}>
                    <Link href={serviceHref(f.slug, s.slug)} className="hover:text-ink hover:underline">
                      {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}
      <div className="flex flex-col justify-between rounded-[20px] bg-lime p-6">
        <div>
          <p className="label">Not sure where to start?</p>
          <p className="display h3 mt-3">Every kind of clean, handled properly.</p>
        </div>
        <div className="mt-8 grid gap-2">
          <Link href="/services" className="btn btn-ink w-full justify-between">
            View all services <ArrowRight width={16} height={16} />
          </Link>
          <Link href="/quote" className="btn w-full justify-between bg-paper/70 hover:bg-paper">
            Request a project quote <ArrowUpRight width={16} height={16} />
          </Link>
        </div>
      </div>
    </div>
  );
}

function MobileSheet({ onClose, whatsapp, phone, me, fams }: { onClose: () => void; whatsapp: string; phone: string; me: Me; fams: typeof families }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => closeRef.current?.focus(), []);
  return (
    <div id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-[70] flex flex-col bg-paper text-ink lg:hidden">
      <div className="flex h-16 items-center justify-between px-5">
        <Link href="/" onClick={onClose} className="text-[1.05rem]" aria-label="AUVIRA home">
          <Wordmark />
        </Link>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close menu" className="grid size-11 place-items-center rounded-full bg-mist">
          <Close />
        </button>
      </div>
      <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-5 pb-6">
        <details className="group border-b border-line">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between display text-[1.9rem]">
            Services <Chevron className="transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid gap-1 pb-4">
            {fams.map((f) => (
              <Link key={f.slug} href={serviceHref(f.slug)} onClick={onClose} className="flex min-h-11 items-center justify-between rounded-[14px] px-3 text-[0.95rem] font-medium hover:bg-mist">
                {f.name} <ArrowRight width={16} height={16} className="opacity-40" />
              </Link>
            ))}
            <Link href="/services" onClick={onClose} className="mt-1 flex min-h-11 items-center rounded-[14px] bg-lime px-3 font-semibold">
              View all services
            </Link>
          </div>
        </details>
        {[...nav, { href: "/help", label: "Help" }].map((n) => (
          <Link key={n.href} href={n.href} onClick={onClose} className="flex min-h-16 items-center border-b border-line display text-[1.9rem]">
            {n.label}
          </Link>
        ))}
        {me ? (
          <>
            <p className="label mt-8 text-ink-soft">{me.name ? `Signed in as ${me.name}` : "Your account"}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {me.portals.map((l) => (
                <Link key={l.href} href={l.href} onClick={onClose} className="flex min-h-12 items-center rounded-[14px] bg-lime px-4 font-semibold">
                  {l.label}
                </Link>
              ))}
              <form action={logout}>
                <button className="flex min-h-12 w-full items-center rounded-[14px] bg-mist px-4 text-left font-semibold">Sign out</button>
              </form>
            </div>
          </>
        ) : (
          <>
            <p className="label mt-8 text-ink-soft">Log in</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {logins.map((l) => (
                <Link key={l.href} href={l.href} onClick={onClose} className="flex min-h-12 items-center rounded-[14px] bg-mist px-4 font-semibold">
                  {l.label}
                </Link>
              ))}
            </div>
            <p className="label mt-6 text-ink-soft">Sign up</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {signups.map((l) => (
                <Link key={l.href} href={l.href} onClick={onClose} className="flex min-h-12 items-center rounded-[14px] px-4 font-semibold ring-1 ring-line">
                  {l.label}
                </Link>
              ))}
            </div>
          </>
        )}
      </nav>
      <div className="grid grid-cols-2 gap-2 border-t border-line p-4" style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}>
        <a href={phone} className="btn btn-ghost">
          <Phone width={18} height={18} /> Call
        </a>
        <a href={whatsapp} className="btn btn-ink">
          <WhatsApp width={18} height={18} /> WhatsApp
        </a>
      </div>
    </div>
  );
}
