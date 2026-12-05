import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { requireRole } from "@/server/auth/session";
import { partnerForUser } from "@/server/services/partners";
import { Card, CardTitle, DL, PageHead, Status, Timeline } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select } from "@/components/app/fields";
import { checkInAction, completeAction, evidenceAction } from "@/server/actions/partner";
import { formatDate, humanise } from "@/lib/format";
import { signedUrl } from "@/server/storage";

export const metadata: Metadata = { title: "Work order", robots: { index: false } };

export default async function WorkOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireRole("partner", "/partners/app");
  const p = await partnerForUser(u.id);
  const { id } = await params;
  const db = await getDb();
  const [wo] = await db.select().from(schema.workOrders).where(eq(schema.workOrders.id, id));
  if (!wo || !p || wo.partnerId !== p.id) notFound();
  const [evidence, history] = await Promise.all([
    db.select().from(schema.completionEvidence).where(eq(schema.completionEvidence.workOrderId, wo.id)).orderBy(asc(schema.completionEvidence.createdAt)),
    db.select().from(schema.statusHistory).where(eq(schema.statusHistory.entityId, wo.id)).orderBy(asc(schema.statusHistory.createdAt)),
  ]);
  return (
    <>
      <PageHead eyebrow="Work order" title={wo.ref} actions={<Status s={wo.status} />} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-6">
          <Card>
            <CardTitle>Job</CardTitle>
            <DL items={[["Scheduled", wo.scheduledDate ? formatDate(wo.scheduledDate) : "To be agreed"], ["Checked in", wo.checkInAt ? formatDate(wo.checkInAt, true) : "Not yet"], ["Checked out", wo.checkOutAt ? formatDate(wo.checkOutAt, true) : "Not yet"], ["Issues", wo.issues]]} />
            {wo.status === "scheduled" && (
              <ActionForm action={checkInAction} className="mt-5">
                <input type="hidden" name="workOrderId" value={wo.id} />
                <SubmitButton className="btn btn-lime">Check in on site</SubmitButton>
              </ActionForm>
            )}
          </Card>
          <Card>
            <CardTitle>Evidence</CardTitle>
            {evidence.length ? (
              <ul className="grid gap-2 text-sm">
                {evidence.map((e) => (
                  <li key={e.id} className="flex justify-between gap-3 rounded-[14px] bg-mist px-4 py-2.5">
                    <span><span className="font-semibold">{humanise(e.kind)}</span>{e.note ? ` · ${e.note}` : ""}</span>
                    <a className="underline" href={signedUrl(e.attachmentId)}>View</a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">No evidence yet. Before and after photos are required; debris jobs also need a licensed-site disposal receipt.</p>
            )}
            {["in_progress", "evidence_submitted", "issue"].includes(wo.status) && (
              <ActionForm action={evidenceAction} resetOnSuccess encType="multipart/form-data" className="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
                <input type="hidden" name="workOrderId" value={wo.id} />
                <Select name="kind" label="Type" required options={[{ value: "before", label: "Before photo" }, { value: "after", label: "After photo" }, { value: "disposal_receipt", label: "Disposal receipt" }, { value: "other", label: "Other" }]} />
                <Input name="note" label="Note" />
                <Input name="file" type="file" label="File" required accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" className="sm:col-span-2" />
                <SubmitButton className="btn btn-ghost sm:col-span-2" pendingLabel="Uploading…">Add evidence</SubmitButton>
              </ActionForm>
            )}
            {["in_progress", "issue"].includes(wo.status) && (
              <ActionForm action={completeAction} className="mt-4">
                <input type="hidden" name="workOrderId" value={wo.id} />
                <SubmitButton className="btn btn-lime">Submit for sign-off</SubmitButton>
              </ActionForm>
            )}
          </Card>
        </div>
        <Card className="h-fit">
          <CardTitle>History</CardTitle>
          <Timeline items={history.map((h) => ({ at: h.createdAt, to: h.toStatus, from: h.fromStatus, note: h.note }))} />
        </Card>
      </div>
    </>
  );
}
