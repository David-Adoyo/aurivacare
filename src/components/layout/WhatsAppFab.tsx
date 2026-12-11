"use client";

import { usePathname } from "next/navigation";
import { WhatsApp } from "@/components/ui/icons";

/** Portals have their own help; the mobile StickyBar already carries WhatsApp. */
const HIDDEN = [/^\/admin/, /^\/account/, /^\/partners\/(app|register)/, /^\/careers\/(app|apply)/, /^\/login/, /^\/documents/];

/** Floating WhatsApp button for desktop visitors (public pages, booking and quote forms). */
export function WhatsAppFab({ href }: { href: string }) {
  const pathname = usePathname();
  if (!href.startsWith("https://wa.me/") || HIDDEN.some((r) => r.test(pathname))) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="fixed bottom-6 right-6 z-40 hidden items-center gap-2 rounded-full bg-[#25D366] px-5 py-3 font-semibold text-ink shadow-[var(--shadow-lift)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 lg:inline-flex print:hidden"
      aria-label="Chat with AUVIRA on WhatsApp"
    >
      <WhatsApp /> Chat on WhatsApp
    </a>
  );
}
