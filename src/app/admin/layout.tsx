import Link from "next/link";
import { requireStaff } from "@/server/auth/session";
import { ADMIN_NAV, ROLE_LABELS, can, isStaffRole, type Role } from "@/server/auth/permissions";
import { logout } from "@/server/actions/auth";

export const instant = false;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireStaff();
  const items = ADMIN_NAV.filter((n) => can(u.roles, n.resource));
  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <div className="min-h-screen bg-mist pt-16">
      <div className="mx-auto grid max-w-[1680px] lg:grid-cols-[248px_1fr]">
        <aside className="border-b border-line bg-paper lg:sticky lg:top-16 lg:h-[calc(100vh-64px)] lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <div className="p-5">
            <p className="label text-ink-soft">Admin</p>
            <p className="mt-1 font-semibold">{u.name ?? u.email}</p>
            <p className="mt-1 flex flex-wrap gap-1">
              {u.roles.filter(isStaffRole).map((r) => (
                <span key={r} className="rounded-full bg-navy px-2 py-0.5 text-[11px] font-semibold text-paper">{ROLE_LABELS[r as Role]}</span>
              ))}
              {u.isDemo && <span className="rounded-full bg-lime px-2 py-0.5 text-[11px] font-bold">Demo</span>}
            </p>
          </div>
          <nav aria-label="Admin" className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-4 lg:block lg:overflow-visible">
            {groups.map((g) => (
              <div key={g} className="shrink-0 lg:mb-4">
                <p className="hidden px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft lg:block">{g}</p>
                <ul className="flex gap-1 lg:block">
                  {items.filter((i) => i.group === g).map((i) => (
                    <li key={i.href}>
                      <Link href={i.href} className="flex min-h-10 items-center whitespace-nowrap rounded-[12px] px-3 text-sm font-medium hover:bg-mist">
                        {i.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <form action={logout} className="shrink-0 px-3 lg:mt-4">
              <button className="min-h-10 text-sm font-semibold text-danger">Sign out</button>
            </form>
          </nav>
        </aside>
        <div className="min-w-0 p-[var(--gutter)] lg:p-8">{children}</div>
      </div>
    </div>
  );
}
