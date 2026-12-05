import Link from "next/link";
import { requireStaff } from "@/server/auth/session";
import { ADMIN_NAV, ROLE_LABELS, can, isStaffRole, type Role } from "@/server/auth/permissions";
import { logout } from "@/server/actions/auth";
import { AdminNav } from "@/components/app/AdminNav";

export const instant = false;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireStaff();
  const items = ADMIN_NAV.filter((n) => can(u.roles, n.resource));
  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <div className="min-h-screen bg-mist pt-16">
      <div className="mx-auto grid max-w-[1680px] lg:grid-cols-[248px_minmax(0,1fr)]">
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
          <AdminNav
            top={items.filter((i) => i.group === "Overview").map(({ href, label }) => ({ href, label }))}
            groups={groups.filter((g) => g !== "Overview" && g !== "Account").map((g) => ({ label: g, items: items.filter((i) => i.group === g).map(({ href, label }) => ({ href, label })) }))}
            footer={
              <div className="flex items-center justify-between gap-2 px-3">
                {items.some((i) => i.href === "/admin/password") && <Link href="/admin/password" className="min-h-10 content-center text-sm font-medium text-ink-soft hover:text-ink">Change password</Link>}
                <form action={logout}>
                  <button className="min-h-10 text-sm font-semibold text-danger">Sign out</button>
                </form>
              </div>
            }
          />
        </aside>
        <div className="min-w-0 p-[var(--gutter)] lg:p-8">{children}</div>
      </div>
    </div>
  );
}
