import type { Metadata } from "next";
import { LetterLinks } from "@/components/app/LetterLinks";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, DL, PageHead, Status, Timeline } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select, Textarea } from "@/components/app/fields";
import { adminInterview, adminMoveApplication, adminScore } from "@/server/actions/admin";
import { trainingFor } from "@/server/services/recruitment";
import { signedUrl } from "@/server/storage";
import { nextStages, type ApplicationStage } from "@/lib/states";
import { formatDate, humanise } from "@/lib/format";

export const metadata: Metadata = { title: "Applicant · Admin", robots: { index: false } };

export default async function AdminApplicant({ params }: { params: Promise<{ id: string }> }) {
  const u = await guard("recruitment");
  if (!u) return <Forbidden />;
  const { id } = await params;
  const db = await getDb();
  const [row] = await db.select({ a: schema.jobApplications, v: schema.vacancies }).from(schema.jobApplications).innerJoin(schema.vacancies, eq(schema.vacancies.id, schema.jobApplications.vacancyId)).where(eq(schema.jobApplications.id, id));
  if (!row) notFound();
  const { a, v } = row;
  const [interviews, history, training] = await Promise.all([
    db.select().from(schema.interviews).where(eq(schema.interviews.applicationId, a.id)),
    db.select().from(schema.statusHistory).where(eq(schema.statusHistory.entityId, a.id)).orderBy(asc(schema.statusHistory.createdAt)),
    trainingFor(a.userId),
  ]);
  const next = nextStages(a.stage as ApplicationStage);
  return (
    <>
      <PageHead eyebrow={`${v.title} · ${a.ref}`} title={a.fullName} actions={<Status s={a.stage} />} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="grid gap-6">
          <Card>
            <CardTitle>Application</CardTitle>
            <DL
              items={[
                ["Phone", a.phone],
                ["Email", a.email],
                ["Areas", a.areas.join(", ")],
                ["Availability", a.availability.join(", ")],
                ["Experience", `${a.experienceYears} years`],
                ["Categories", a.categories.join(", ") || "—"],
                ["Skills", a.skills.join(", ") || "—"],
                ["Languages", a.languages.join(", ")],
                ["References", a.referencesText],
                ["CV", a.cvAttachmentId ? <a key="cv" className="underline" href={signedUrl(a.cvAttachmentId)}>Open CV</a> : "Not provided"],
                ["Consent", formatDate(a.consentAt, true)],
                ["Training", `${training.filter((t) => t.completed).length}/${training.length} modules`],
              ]}
            />
          </Card>
          <Card>
            <CardTitle>Interviews</CardTitle>
            {interviews.length === 0 && <p className="text-sm text-ink-soft">None scheduled.</p>}
            {interviews.map((i) => (
              <div key={i.id} className="mb-4 rounded-[14px] bg-mist p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <p className="font-semibold">{i.scheduledAt.replace("T", " ")} · {humanise(i.mode)}{i.location ? ` · ${i.location}` : ""}</p>
                  <Status s={i.status} />
                </div>
                {i.scorecard ? (
                  <p className="mt-2 text-sm">{Object.entries(i.scorecard).map(([k, n]) => `${humanise(k)} ${n}/5`).join(" · ")}{i.notes ? ` · ${i.notes}` : ""}</p>
                ) : (
                  <ActionForm action={adminScore} className="mt-3 grid gap-3 sm:grid-cols-4">
                    <input type="hidden" name="interviewId" value={i.id} />
                    <input type="hidden" name="id" value={a.id} />
                    {["reliability", "attention_to_detail", "communication", "practical_skill"].map((k) => (
                      <Select key={k} name={k} label={humanise(k)} options={["1", "2", "3", "4", "5"]} />
                    ))}
                    <Textarea name="notes" label="Notes" rows={2} className="sm:col-span-4" />
                    <SubmitButton className="btn btn-ghost !min-h-10 text-sm sm:col-span-4">Save scorecard</SubmitButton>
                  </ActionForm>
                )}
              </div>
            ))}
            <ActionForm action={adminInterview} className="mt-2 grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
              <input type="hidden" name="id" value={a.id} />
              <Input name="scheduledAt" type="datetime-local" label="Date and time" required />
              <Select name="mode" label="Mode" options={[{ value: "in_person", label: "In person" }, { value: "phone", label: "Phone" }, { value: "video", label: "Video" }]} defaultValue="in_person" />
              <Input name="location" label="Location / link" />
              <SubmitButton className="btn btn-ink sm:col-span-3">Invite to interview</SubmitButton>
            </ActionForm>
          </Card>
        </div>
        <div className="grid h-fit gap-6">
          {next.length > 0 && (
            <Card>
              <CardTitle>Move stage</CardTitle>
              <ActionForm action={adminMoveApplication} className="grid gap-3">
                <input type="hidden" name="id" value={a.id} />
                <Input name="note" label="Note (internal)" />
                {(a.stage === "offer" || a.stage === "accepted") && <Input name="startDate" type="date" label="Start date (for hire)" />}
                <div className="flex flex-wrap gap-2">
                  {next.map((s) => (
                    <SubmitButton key={s} className={`btn !min-h-10 text-sm ${s === "rejected" ? "btn-ghost !text-danger" : "btn-ghost"}`} name="to" value={s}>{humanise(s)}</SubmitButton>
                  ))}
                  {(a.stage === "offer" || a.stage === "accepted") && <SubmitButton className="btn btn-lime !min-h-10 text-sm" name="to" value="hire">Hire → employee</SubmitButton>}
                </div>
              </ActionForm>
            </Card>
          )}
          <LetterLinks context="application" recordId={a.id} roles={u.roles} />
          <Card>
            <CardTitle>History</CardTitle>
            <Timeline items={history.map((h) => ({ at: h.createdAt, to: h.toStatus, from: h.fromStatus, note: h.note }))} />
          </Card>
        </div>
      </div>
    </>
  );
}
