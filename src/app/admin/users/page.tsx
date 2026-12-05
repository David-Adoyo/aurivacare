import type { Metadata } from "next";
import Link from "next/link";
import { and, count, desc, ilike, inArray, or } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { audit } from "@/server/audit";
import { ROLE_DESCRIPTIONS, ROLE_LABELS, STAFF_ROLES, SUPER_ADMIN_LIMIT, isStaffRole, type Role } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select } from "@/components/app/fields";
import { adminCreateStaff } from "@/server/actions/admin";

export const metadata: Metadata = { title: "Accounts · Admin", robots: { index: false } };

const TABS = [
  { key: "all", label: "All" },
  { key: "staff", label: "Staff" },
  { key: "customer", label: "Customers" },
  { key: "partner", label: "Partners" },
  { key: "applicant", label: "Applicants" },
  { key: "employee", label: "Employees" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const fmtDate = (d: Date) => new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" }).format(d);

export default async function AdminAccounts({ searchParams }: { searchParams: Promise<{ type?: string; q?: string }> }) {
  const u = await guard("users", "write");
  if (!u) return <Forbidden />;
  const sp = await searchParams;
  const tab: Tab = TABS.some((t) => t.key === sp.type) ? (sp.type as Tab) : "all";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const db = await getDb();

  // Which user ids belong to the chosen tab.
  const roleFilter: string[] | null = tab === "all" ? null : tab === "staff" ? [...STAFF_ROLES] : [tab];
  const idsInTab = roleFilter ? [...new Set((await db.select({ userId: schema.userRoles.userId }).from(schema.userRoles).where(inArray(schema.userRoles.role, roleFilter))).map((r) => r.userId))] : null;

  const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  const search = q ? or(ilike(schema.users.name, like), ilike(schema.users.email, like), ilike(schema.users.phone, like)) : undefined;
  const users =
    idsInTab && !idsInTab.length
      ? []
      : await db
          .select()
          .from(schema.users)
          .where(and(idsInTab ? inArray(schema.users.id, idsInTab) : undefined, search))
          .orderBy(desc(schema.users.createdAt))
          .limit(300);
  const shown = users;
  const ids = shown.map((x) => x.id);
  const roles = ids.length ? await db.select().from(schema.userRoles).where(inArray(schema.userRoles.userId, ids)) : [];

  // Tab counts and the super admin quota.
  const roleCounts = await db.select({ role: schema.userRoles.role, n: count() }).from(schema.userRoles).groupBy(schema.userRoles.role);
  const [{ n: total }] = await db.select({ n: count() }).from(schema.users);
  const staffIds = await db.select({ userId: schema.userRoles.userId }).from(schema.userRoles).where(inArray(schema.userRoles.role, [...STAFF_ROLES]));
  const countFor = (t: Tab) => (t === "all" ? total : t === "staff" ? new Set(staffIds.map((s) => s.userId)).size : (roleCounts.find((r) => r.role === t)?.n ?? 0));
  const superAdmins = roleCounts.find((r) => r.role === "super_admin")?.n ?? 0;
  const roleOptions = STAFF_ROLES.filter((r) => r !== "super_admin" || superAdmins < SUPER_ADMIN_LIMIT).map((r) => ({ value: r, label: `${ROLE_LABELS[r]}: ${ROLE_DESCRIPTIONS[r]}` }));

  await audit(u, "view_sensitive", "accounts", null, { tab, q: q || undefined, rows: shown.length });

  return (
    <>
      <PageHead eyebrow="System" title="Accounts and roles">
        Every account on AUVIRA CARE: staff, customers, partners, applicants and employees. Open an account to see its activity, change staff roles or sign it out everywhere. Viewing this list is recorded in the audit log.
      </PageHead>

      <nav aria-label="Account types" className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/users${t.key === "all" ? "" : `?type=${t.key}`}`}
            aria-current={tab === t.key ? "page" : undefined}
            className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 ring-line ${tab === t.key ? "bg-navy text-paper ring-navy" : "bg-paper hover:bg-mist"}`}
          >
            {t.label} <span className={`text-xs ${tab === t.key ? "text-lime" : "text-ink-soft"}`}>{countFor(t.key)}</span>
          </Link>
        ))}
      </nav>

      <div className={`grid gap-6 ${tab === "staff" ? "xl:grid-cols-[minmax(0,1fr)_400px]" : ""}`}>
        <Card>
          <form className="mb-4 flex gap-2" role="search">
            {tab !== "all" && <input type="hidden" name="type" value={tab} />}
            <label htmlFor="q" className="sr-only">Search accounts</label>
            <input id="q" name="q" defaultValue={q} placeholder="Search name, email or phone" className="min-h-11 w-full rounded-[12px] border border-line bg-paper px-4 text-sm" />
            <button className="btn btn-ink min-h-11 px-5 text-sm">Search</button>
          </form>
          <Table
            head={["Name", "Email / phone", "Account type", "Joined", ""]}
            empty={q ? "No accounts match that search." : "No accounts of this type yet."}
            rows={shown.map((a) => {
              const mine = roles.filter((r) => r.userId === a.id).map((r) => r.role as Role);
              return [
                <span key="n" className="font-semibold">{a.name ?? "—"}{a.isDemo && <span className="ml-2 rounded-full bg-lime px-2 py-0.5 text-[10px] font-bold">Demo</span>}</span>,
                <span key="c" className="text-ink-soft">{a.email ?? "—"}{a.phone && <><br />{a.phone}</>}</span>,
                <div key="r" className="flex flex-wrap gap-1">
                  {mine.length ? mine.map((r) => (
                    <span key={r} className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${isStaffRole(r) ? "bg-navy text-paper" : "bg-mist ring-1 ring-line"}`}>{ROLE_LABELS[r] ?? r}</span>
                  )) : <span className="text-ink-soft">No role</span>}
                </div>,
                <span key="d" className="whitespace-nowrap text-ink-soft">{fmtDate(a.createdAt)}</span>,
                <Link key="o" href={`/admin/users/${a.id}`} className="font-semibold underline underline-offset-4">Open</Link>,
              ];
            })}
          />
          {shown.length === 300 && <p className="mt-3 text-xs text-ink-soft">Showing the newest 300. Search to narrow the list.</p>}
        </Card>

        {tab === "staff" && (
          <Card className="h-fit">
            <CardTitle>Add a staff account</CardTitle>
            <p className="-mt-2 mb-4 text-sm text-ink-soft">For Finance, Operations, Support and other staff. Give each person only the role they need; you can add more roles from their account later.</p>
            <ActionForm action={adminCreateStaff} resetOnSuccess className="grid gap-4">
              <Input name="name" label="Full name" />
              <Input name="email" type="email" label="Work email" required />
              <Select name="role" label="Role" required options={roleOptions} />
              <p className="-mt-2 text-xs text-ink-soft">
                Super administrators: {superAdmins} of {SUPER_ADMIN_LIMIT}.{superAdmins >= SUPER_ADMIN_LIMIT && " The limit is reached, so the role is not offered."}
              </p>
              <Input name="password" type="password" label="Temporary password" required autoComplete="new-password" hint="At least 12 characters. Share it privately; they should change it after signing in. Every sign-in also needs an emailed code." />
              <SubmitButton>Create staff account</SubmitButton>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}

