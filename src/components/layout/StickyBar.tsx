"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { WhatsApp } from "@/components/ui/icons";

const HIDDEN = [/^\/book/, /^\/quote/, /^\/account/, /^\/admin/, /^\/partners\/(app|register)/, /^\/careers\/(app|apply)/];

/** Mobile bottom action bar, shown once the hero has scrolled away. */
export function StickyBar({ whatsapp }: { whatsapp: string }) {
  const pathname = usePathname();
  const hidden = HIDDEN.some((r) => r.test(pathname));
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (hidden) return;
    const sentinel = document.getElementById("hero-end");
    if (sentinel && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0));
      io.observe(sentinel);
      return () => io.disconnect();
    }
    const on = () => setShow(window.scrollY > 420);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [hidden, pathname]);

  useEffect(() => {
    document.body.classList.toggle("has-sticky-bar", !hidden);
    return () => document.body.classList.remove("has-sticky-bar");
  }, [hidden]);

  if (hidden) return null;
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 px-3 pt-2 transition-transform duration-300 lg:hidden ${show ? "translate-y-0" : "translate-y-[120%]"}`}
      style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      aria-hidden={!show}
    >
      <div className="grid grid-cols-[1fr_auto] gap-2 rounded-full bg-ink/95 p-1.5 shadow-[var(--shadow-lift)] backdrop-blur">
        <Link href="/book" tabIndex={show ? 0 : -1} className="btn btn-lime w-full">
          Book a Clean
        </Link>
        <a href={whatsapp} tabIndex={show ? 0 : -1} className="btn !px-5 text-paper hover:bg-white/10" aria-label="WhatsApp AUVIRA CARE">
          <WhatsApp /> <span className="sr-only sm:not-sr-only">WhatsApp</span>
        </a>
      </div>
    </div>
  );
}
