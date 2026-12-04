import type { Metadata } from "next";
import { inArray } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { ROLE_LABELS, STAFF_ROLES, type Role } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select } from "@/components/app/fields";
import { adminCreateStaff, adminRevokeRole } from "@/server/actions/admin";

export const metadata: Metadata = { title: "Users · Admin", robots: { index: false } };

export default async function AdminUsers() {
  if (!(await guard("users", "write"))) return <Forbidden />;
  const db = await getDb();
  const roles = await db.select().from(schema.userRoles).where(inArray(schema.userRoles.role, [...STAFF_ROLES]));
  const users = roles.length ? await db.select().from(schema.users).where(inArray(schema.users.id, [...new Set(roles.map((r) => r.userId))])) : [];
  return (
    <>
      <PageHead eyebrow="System" title="Staff and roles">Least privilege: give each person only the roles they need. Removing a role ends their sessions.</PageHead>
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <Card>
          <Table
            head={["Name", "Email", "Roles"]}
            rows={users.map((u) => [
              u.name ?? "—",
              u.email,
              <div key="r" className="flex flex-wrap gap-1">
                {roles.filter((r) => r.userId === u.id).map((r) => (
                  <ActionForm key={r.role} action={adminRevokeRole}>
                    <input type="hidden" name="userId" value={u.id} />
                    <input type="hidden" name="role" value={r.role} />
                    <SubmitButton className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-1 text-xs font-semibold text-paper" pendingLabel="…">{ROLE_LABELS[r.role as Role]} <span aria-label={`Remove ${r.role}`}>×</span></SubmitButton>
                  </ActionForm>
                ))}
              </div>,
            ])}
          />
        </Card>
        <Card className="h-fit">
          <CardTitle>Add staff member</CardTitle>
          <ActionForm action={adminCreateStaff} resetOnSuccess className="grid gap-4">
            <Input name="name" label="Name" />
            <Input name="email" type="email" label="Work email" required />
            <Select name="role" label="Role" required options={STAFF_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))} />
            <Input name="password" type="password" label="Temporary password" required autoComplete="new-password" hint="At least 12 characters. Share it securely; every login also needs an emailed code." />
            <SubmitButton>Grant access</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
