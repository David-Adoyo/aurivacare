import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, DL, PageHead, Status, Timeline } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Textarea } from "@/components/app/fields";
import { adminIssue, adminSignOff } from "@/server/actions/admin";
import { signedUrl } from "@/server/storage";
import { formatDate, humanise } from "@/lib/format";

export const metadata: Metadata = { title: "Work order · Admin", robots: { index: false } };

export default async function AdminWorkOrder({ params }: { params: Promise<{ id: string }> }) {
  const u = await guard("work_orders");
  if (!u) return <Forbidden />;
  const { id } = await params;
  const db = await getDb();
  const [wo] = await db.select().from(schema.workOrders).where(eq(schema.workOrders.id, id));
  if (!wo) notFound();
  const [evidence, history, [partner]] = await Promise.all([
    db.select().from(schema.completionEvidence).where(eq(schema.completionEvidence.workOrderId, wo.id)).orderBy(asc(schema.completionEvidence.createdAt)),
    db.select().from(schema.statusHistory).where(eq(schema.statusHistory.entityId, wo.id)).orderBy(asc(schema.statusHistory.createdAt)),
    wo.partnerId ? db.select().from(schema.partnerCompanies).where(eq(schema.partnerCompanies.id, wo.partnerId)) : Promise.resolve([]),
  ]);
  const write = can(u.roles, "work_orders", "write");
  return (
    <>
      <PageHead eyebrow="Work order" title={wo.ref} actions={<Status s={wo.status} />} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid gap-6">
          <Card>
            <CardTitle>Job</CardTitle>
            <DL items={[["Partner", partner?.name ?? "AUVIRA CARE team"], ["Scheduled", wo.scheduledDate], ["Checked in", wo.checkInAt ? formatDate(wo.checkInAt, true) : "—"], ["Checked out", wo.checkOutAt ? formatDate(wo.checkOutAt, true) : "—"], ["Issues", wo.issues]]} />
          </Card>
          <Card>
            <CardTitle>Evidence ({evidence.length})</CardTitle>
            {evidence.length ? (
              <ul className="grid gap-2 sm:grid-cols-2">
                {evidence.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 rounded-[14px] bg-mist px-4 py-3 text-sm">
                    <span><span className="font-semibold">{humanise(e.kind)}</span>{e.note ? ` · ${e.note}` : ""}<span className="block text-xs text-ink-soft">{formatDate(e.createdAt, true)}</span></span>
                    <a href={signedUrl(e.attachmentId)} className="underline">Open</a>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-soft">No evidence submitted.</p>}
          </Card>
        </div>
        <div className="grid h-fit gap-6">
          {write && wo.status === "evidence_submitted" && (
            <Card>
              <CardTitle>Quality sign-off</CardTitle>
              <p className="mb-4 text-sm text-ink-soft">Signing off creates the payout entry for finance. Check the before and after photos first.</p>
              <ActionForm action={adminSignOff}>
                <input type="hidden" name="id" value={wo.id} />
                <SubmitButton className="btn btn-lime w-full justify-center">Sign off job</SubmitButton>
              </ActionForm>
            </Card>
          )}
          {write && ["scheduled", "in_progress", "evidence_submitted"].includes(wo.status) && (
            <Card>
              <CardTitle>Report an issue</CardTitle>
              <ActionForm action={adminIssue} className="grid gap-4">
                <input type="hidden" name="id" value={wo.id} />
                <Textarea name="issue" label="Issue" required rows={3} />
                <SubmitButton className="btn btn-ghost">Send back to partner</SubmitButton>
              </ActionForm>
            </Card>
          )}
          <Card>
            <CardTitle>History</CardTitle>
            <Timeline items={history.map((h) => ({ at: h.createdAt, to: h.toStatus, from: h.fromStatus, note: h.note }))} />
          </Card>
        </div>
      </div>
    </>
  );
}
