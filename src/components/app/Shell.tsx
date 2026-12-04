import Link from "next/link";
import { logout } from "@/server/actions/auth";
import type { SessionUser } from "@/server/auth/session";
import { maskPhone } from "@/lib/format";

/** Portal shell: sub-navigation + identity + sign out. */
export function Shell({ user, title, nav, children, wide = false }: { user: SessionUser; title: string; nav: { href: string; label: string }[]; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="px-[var(--gutter)] pb-20 pt-[calc(64px+var(--gutter))]">
      <div className={`mx-auto ${wide ? "max-w-[1520px]" : "max-w-[1240px]"}`}>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-navy px-5 py-4 text-paper on-dark sm:px-6">
          <div className="flex items-center gap-3">
            <span aria-hidden className="grid size-10 place-items-center rounded-full bg-lime font-bold text-ink">
              {(user.name ?? user.email ?? "A").slice(0, 1).toUpperCase()}
            </span>
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-paper/70">{title}</p>
              <p className="font-semibold">{user.name ?? user.email ?? maskPhone(user.phone)}</p>
            </div>
            {user.isDemo && <span className="ml-2 rounded-full bg-lime/90 px-2.5 py-0.5 text-xs font-bold text-ink">Demo account</span>}
          </div>
          <nav aria-label={title} className="no-scrollbar -mx-1 flex max-w-full gap-1 overflow-x-auto">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold text-paper/85 hover:bg-white/10 hover:text-paper">
                {n.label}
              </Link>
            ))}
            <form action={logout}>
              <button className="inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold text-lime hover:bg-white/10">Sign out</button>
            </form>
          </nav>
        </div>
        {children}
      </div>
    </div>
  );
}
