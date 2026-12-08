import type { Metadata } from "next";
import Link from "next/link";
import { canUseLetters } from "@/server/letters";
import { desc } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Status } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Select, Textarea } from "@/components/app/fields";
import { adminComplaint } from "@/server/actions/admin";
import { formatDate, humanise } from "@/lib/format";

export const metadata: Metadata = { title: "Complaints · Admin", robots: { index: false } };

export default async function AdminComplaints() {
  const u = await guard("complaints");
  if (!u) return <Forbidden />;
  const db = await getDb();
  const rows = await db.select().from(schema.complaints).orderBy(desc(schema.complaints.createdAt));
  const write = can(u.roles, "complaints", "write");
  const letters = canUseLetters(u.roles, "complaint");
  return (
    <>
      <PageHead eyebrow="Customers" title="Complaints and incidents" />
      <div className="grid gap-4">
        {rows.length === 0 && <Card><p className="text-sm text-ink-soft">No complaints.</p></Card>}
        {rows.map((c) => (
          <Card key={c.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{c.kind === "reclean" ? "Re-clean request" : humanise(c.kind)} · {formatDate(c.createdAt, true)}</p>
              <Status s={c.status === "resolved" ? "completed" : c.status === "open" ? "pending" : "under_review"} label={humanise(c.status)} />
            </div>
            <p className="mt-2 text-sm">{c.body}</p>
            {c.resolution && <p className="mt-2 text-sm text-ink-soft">Resolution: {c.resolution}</p>}
            {letters && (
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <span className="text-ink-soft">Letters:</span>
                <Link className="font-semibold underline underline-offset-4" target="_blank" href={`/documents/letter/complaint-acknowledgement?record=${c.id}`}>Acknowledgement</Link>
                {c.resolution && <Link className="font-semibold underline underline-offset-4" target="_blank" href={`/documents/letter/complaint-resolution?record=${c.id}`}>Resolution</Link>}
              </p>
            )}
            {write && c.status !== "resolved" && (
              <ActionForm action={adminComplaint} className="mt-4 grid gap-3 sm:grid-cols-[200px_1fr_auto] sm:items-end">
                <input type="hidden" name="id" value={c.id} />
                <Select name="status" label="Status" required defaultValue={c.status} options={[{ value: "open", label: "Open" }, { value: "investigating", label: "Investigating" }, { value: "resolved", label: "Resolved" }]} />
                <Textarea name="resolution" label="Resolution / notes" rows={1} defaultValue={c.resolution ?? undefined} />
                <SubmitButton className="btn btn-ink !min-h-11 text-sm">Save</SubmitButton>
              </ActionForm>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
