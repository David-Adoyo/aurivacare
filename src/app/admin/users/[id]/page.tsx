import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, count, desc, eq, gt, or } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { audit } from "@/server/audit";
import { ROLE_DESCRIPTIONS, ROLE_LABELS, STAFF_ROLES, SUPER_ADMIN_LIMIT, isStaffRole, type Role } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, DL, PageHead, Status, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input } from "@/components/app/fields";
import { Select } from "@/components/app/fields";
import { adminChangeSignIn, adminEndSessions, adminSendPasswordReset, adminGrantRole, adminRevokeRole } from "@/server/actions/admin";

export const metadata: Metadata = { title: "Account · Admin", robots: { index: false } };

const when = (d: Date) => new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Africa/Nairobi" }).format(d);

export default async function AdminAccount({ params }: { params: Promise<{ id: string }> }) {
  const me = await guard("users", "write");
  if (!me) return <Forbidden />;
  const { id } = await params;
  const db = await getDb();
  const [a] = await db.select().from(schema.users).where(eq(schema.users.id, id));
  if (!a) notFound();

  const [roles, [{ n: activeSessions }], bookings, quotes, partner, applications, [employee], activity, superAdmins] = await Promise.all([
    db.select().from(schema.userRoles).where(eq(schema.userRoles.userId, id)),
    db.select({ n: count() }).from(schema.sessions).where(and(eq(schema.sessions.userId, id), gt(schema.sessions.expiresAt, new Date()))),
    db.select().from(schema.bookings).where(eq(schema.bookings.customerId, id)).orderBy(desc(schema.bookings.createdAt)).limit(10),
    db.select().from(schema.quoteRequests).where(eq(schema.quoteRequests.customerId, id)).orderBy(desc(schema.quoteRequests.createdAt)).limit(10),
    db.select().from(schema.partnerCompanies).where(eq(schema.partnerCompanies.ownerUserId, id)),
    db.select().from(schema.jobApplications).where(eq(schema.jobApplications.userId, id)).orderBy(desc(schema.jobApplications.createdAt)).limit(10),
    db.select().from(schema.employees).where(eq(schema.employees.userId, id)),
    db.select().from(schema.auditLogs).where(or(eq(schema.auditLogs.actorUserId, id), eq(schema.auditLogs.resourceId, id))).orderBy(desc(schema.auditLogs.createdAt)).limit(15),
    db.select({ userId: schema.userRoles.userId }).from(schema.userRoles).where(eq(schema.userRoles.role, "super_admin")),
  ]);
  await audit(me, "view_sensitive", "account", id);

  const roleList = roles.map((r) => r.role as Role);
  const staffRoles = roleList.filter(isStaffRole);
  const isStaff = staffRoles.length > 0 || !!a.passwordHash;
  const capFull = superAdmins.filter((s) => s.userId !== id).length >= SUPER_ADMIN_LIMIT;
  const grantable = STAFF_ROLES.filter((r) => !staffRoles.includes(r) && (r !== "super_admin" || !capFull));
  const locked = a.lockedUntil && a.lockedUntil > new Date();

  return (
    <>
      <PageHead eyebrow={<Link href="/admin/users" className="underline underline-offset-4">Accounts</Link>} title={a.name ?? a.email ?? a.phone ?? "Account"}>
        {roleList.length ? roleList.map((r) => ROLE_LABELS[r] ?? r).join(" · ") : "No role"}
      </PageHead>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="grid h-fit gap-6">
          <Card>
            <CardTitle>Details</CardTitle>
            <DL
              items={[
                ["Name", a.name ?? "—"],
                ["Email", a.email ?? "—"],
                ["Phone", a.phone ?? "—"],
                ["Joined", when(a.createdAt)],
                ["Sign-in", isStaff ? "Password and emailed code" : "One-time code to phone"],
                ["Status", locked ? `Locked until ${when(a.lockedUntil!)}` : a.deletionRequestedAt ? `Deletion requested ${when(a.deletionRequestedAt)}` : "Active"],
                ["Signed in on", `${activeSessions} device${activeSessions === 1 ? "" : "s"}`],
                ["Notifications", [a.notifyEmail && "Email", a.notifySms && "SMS"].filter(Boolean).join(", ") || "Off"],
                ...(a.isDemo ? [["Demo", "Demo account (preview data)"] as [string, string]] : []),
              ]}
            />
          </Card>

          {partner.length > 0 && (
            <Card>
              <CardTitle>Partner company</CardTitle>
              <Table head={["Company", "Status", ""]} rows={partner.map((p) => [p.name, <Status key="s" s={p.status} />, <Link key="o" href={`/admin/partners/${p.id}`} className="font-semibold underline underline-offset-4">Open</Link>])} />
            </Card>
          )}
          {employee && (
            <Card>
              <CardTitle>Employee record</CardTitle>
              <DL items={[["Employee no.", employee.employeeNo], ["Start date", employee.startDate ?? "—"], ["Status", <Status key="s" s={employee.status} />]]} />
            </Card>
          )}
          {applications.length > 0 && (
            <Card>
              <CardTitle>Job applications</CardTitle>
              <Table head={["Ref", "Stage", "Applied", ""]} rows={applications.map((j) => [j.ref, <Status key="s" s={j.stage} />, when(j.createdAt), <Link key="o" href={`/admin/recruitment/${j.id}`} className="font-semibold underline underline-offset-4">Open</Link>])} />
            </Card>
          )}
          {bookings.length > 0 && (
            <Card>
              <CardTitle>Bookings (latest 10)</CardTitle>
              <Table head={["Ref", "Service", "Status", ""]} rows={bookings.map((b) => [b.ref, b.serviceSlug, <Status key="s" s={b.status} />, <Link key="o" href={`/admin/bookings/${b.id}`} className="font-semibold underline underline-offset-4">Open</Link>])} />
            </Card>
          )}
          {quotes.length > 0 && (
            <Card>
              <CardTitle>Quote requests (latest 10)</CardTitle>
              <Table head={["Ref", "Organisation", "Status", ""]} rows={quotes.map((q) => [q.ref, q.organisation ?? "—", <Status key="s" s={q.status} />, <Link key="o" href={`/admin/quotes/${q.id}`} className="font-semibold underline underline-offset-4">Open</Link>])} />
            </Card>
          )}

          <Card>
            <CardTitle>Recent activity</CardTitle>
            <Table
              head={["When", "Action", "Record"]}
              empty="No recorded activity yet."
              rows={activity.map((e) => [
                <span key="w" className="whitespace-nowrap text-ink-soft">{when(e.createdAt)}</span>,
                `${e.actorUserId === id ? "" : "On this account: "}${e.action.replaceAll("_", " ")}`,
                <span key="r" className="text-ink-soft">{e.resourceType.replaceAll("_", " ")}</span>,
              ])}
            />
          </Card>
        </div>

        <div className="grid h-fit gap-6">
          <Card>
            <CardTitle>Staff roles</CardTitle>
            {staffRoles.length ? (
              <ul className="grid gap-2">
                {staffRoles.map((r) => (
                  <li key={r} className="flex items-start justify-between gap-3 rounded-[14px] bg-mist px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold">{ROLE_LABELS[r]}</p>
                      <p className="text-xs text-ink-soft">{ROLE_DESCRIPTIONS[r]}</p>
                    </div>
                    {!(id === me.id && r === "super_admin") && (
                      <ActionForm action={adminRevokeRole}>
                        <input type="hidden" name="userId" value={id} />
                        <input type="hidden" name="role" value={r} />
                        <SubmitButton className="text-xs font-semibold text-danger underline underline-offset-4" pendingLabel="Removing…">Remove</SubmitButton>
                      </ActionForm>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">No staff roles.</p>
            )}
            {a.passwordHash ? (
              grantable.length > 0 && (
                <ActionForm action={adminGrantRole} className="mt-4 grid gap-3">
                  <input type="hidden" name="userId" value={id} />
                  <Select name="role" label="Add a role" required options={grantable.map((r) => ({ value: r, label: ROLE_LABELS[r] }))} />
                  {capFull && !staffRoles.includes("super_admin") && <p className="-mt-1 text-xs text-ink-soft">Super administrator is not offered: {SUPER_ADMIN_LIMIT} of {SUPER_ADMIN_LIMIT} already exist.</p>}
                  <SubmitButton>Add role</SubmitButton>
                </ActionForm>
              )
            ) : (
              <p className="mt-3 text-xs text-ink-soft">This is a {roleList.map((r) => ROLE_LABELS[r]?.toLowerCase()).join(" / ") || "portal"} account that signs in with a phone code. To make someone staff, create a staff account with their work email under Accounts → Staff.</p>
            )}
          </Card>

          {id !== me.id && (
            <Card>
              <CardTitle>Security</CardTitle>
              <p className="mb-3 text-sm text-ink-soft">Ends every signed-in session for this account. They can sign in again normally.</p>
              <ActionForm action={adminEndSessions}>
                <input type="hidden" name="userId" value={id} />
                <SubmitButton className="btn btn-ghost" pendingLabel="Signing out…">Sign out everywhere</SubmitButton>
              </ActionForm>
              {a.passwordHash && a.email ? (
                <>
                  <p className="mb-3 mt-6 text-sm text-ink-soft">Forgotten password? Email them a reset code. They choose a new password themselves; you never see it.</p>
                  <ActionForm action={adminSendPasswordReset}>
                    <input type="hidden" name="userId" value={id} />
                    <SubmitButton className="btn btn-ghost" pendingLabel="Sending…">Email a password reset code</SubmitButton>
                  </ActionForm>
                </>
              ) : (
                <>
                  <p className="mb-3 mt-6 text-sm text-ink-soft">No password: this account signs in with a one-time code. Lost or changed phone? Check who you are speaking to, then move the account to the new number or email.</p>
                  <ActionForm action={adminChangeSignIn} className="grid gap-3">
                    <input type="hidden" name="userId" value={id} />
                    <Input name="phone" label="Phone number" defaultValue={a.phone ?? ""} inputMode="tel" placeholder="0712 345 678" />
                    <Input name="email" label="Email" type="email" defaultValue={a.email ?? ""} />
                    <SubmitButton className="btn btn-ghost">Change sign-in details</SubmitButton>
                  </ActionForm>
                </>
              )}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
