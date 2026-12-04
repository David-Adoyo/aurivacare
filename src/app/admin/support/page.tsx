import type { Metadata } from "next";
import { desc } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Status, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { adminMessage } from "@/server/actions/admin";
import { formatDate, maskPhone } from "@/lib/format";

export const metadata: Metadata = { title: "Support · Admin", robots: { index: false } };

export default async function AdminSupport() {
  const u = await guard("support");
  if (!u) return <Forbidden />;
  const db = await getDb();
  const [msgs, leads] = await Promise.all([
    db.select().from(schema.contactMessages).orderBy(desc(schema.contactMessages.createdAt)).limit(200),
    db.select().from(schema.leads).orderBy(desc(schema.leads.createdAt)).limit(100),
  ]);
  const write = can(u.roles, "support", "write");
  return (
    <>
      <PageHead eyebrow="Customers" title="Support inbox" />
      <div className="grid gap-6">
        <div className="grid gap-4">
          {msgs.length === 0 && <Card><p className="text-sm text-ink-soft">No messages.</p></Card>}
          {msgs.map((m) => (
            <Card key={m.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{m.topic} · {m.name} <span className="font-normal text-ink-soft">· {m.email ?? maskPhone(m.phone)} · {formatDate(m.createdAt, true)}</span></p>
                <Status s={m.status === "new" ? "new" : m.status === "open" ? "pending" : "closed"} label={m.status} />
              </div>
              <p className="mt-2 whitespace-pre-line text-sm">{m.body}</p>
              {write && m.status !== "closed" && (
                <ActionForm action={adminMessage} className="mt-3 flex gap-2">
                  <input type="hidden" name="id" value={m.id} />
                  {m.status === "new" && <SubmitButton className="btn btn-ghost !min-h-9 text-xs" name="status" value="open">Take</SubmitButton>}
                  <SubmitButton className="btn btn-ghost !min-h-9 text-xs" name="status" value="closed">Close</SubmitButton>
                </ActionForm>
              )}
            </Card>
          ))}
        </div>
        <Card>
          <CardTitle>Out-of-area interest</CardTitle>
          <Table empty="None yet." head={["Area", "Phone", "When"]} rows={leads.map((l) => [l.area ?? "—", maskPhone(l.phone), formatDate(l.createdAt)])} />
        </Card>
      </div>
    </>
  );
}
