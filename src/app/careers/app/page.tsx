import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { redirect } from "next/navigation";
import { getSession, requireRole } from "@/server/auth/session";
import { trainingFor } from "@/server/services/recruitment";
import { Card, CardTitle, Empty, PageHead, Status } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { interviewAction, withdrawApplicationAction } from "@/server/actions/careers";
import { APPLICATION_STAGES } from "@/lib/states";
import { formatDate, humanise } from "@/lib/format";

export const metadata: Metadata = { title: "Your applications", robots: { index: false } };

const PUBLIC_STAGES = ["new", "under_review", "shortlisted", "interview", "offer", "onboarding"] as const;

export default async function ApplicantHome({ searchParams }: { searchParams: Promise<{ applied?: string }> }) {
  const session = await getSession();
  if (session?.roles.includes("employee") && !session.roles.includes("applicant")) redirect("/careers/app/shifts");
  const u = await requireRole("applicant", "/careers/app");
  const isEmployee = u.roles.includes("employee");
  const sp = await searchParams;
  const db = await getDb();
  const apps = await db
    .select({ a: schema.jobApplications, v: schema.vacancies })
    .from(schema.jobApplications)
    .innerJoin(schema.vacancies, eq(schema.vacancies.id, schema.jobApplications.vacancyId))
    .where(eq(schema.jobApplications.userId, u.id))
    .orderBy(desc(schema.jobApplications.createdAt));
  const interviews = apps.length ? await db.select().from(schema.interviews).where(inArray(schema.interviews.applicationId, apps.map((x) => x.a.id))) : [];
  const training = await trainingFor(u.id);
  const doneCount = training.filter((t) => t.completed).length;
  return (
    <>
      {sp.applied && (
        <div role="status" className="mb-6 rounded-[20px] bg-lime p-5 sm:p-6">
          <p className="display text-[1.6rem]">Application received.</p>
          <p className="mt-1 text-sm">We will text you as it moves forward. Meanwhile, the training modules below are a good head start.</p>
        </div>
      )}
      <PageHead eyebrow="Applicant" title="Your applications" />
      {isEmployee && (
        <Link href="/careers/app/shifts" className="mb-6 block rounded-[20px] bg-navy px-5 py-4 text-paper hover:opacity-95">
          <span className="font-semibold">You are on the team.</span> See your shifts, clock in and out, and your hours →
        </Link>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-6">
          {apps.length === 0 && <Empty title="No applications yet" cta={{ href: "/careers/vacancies", label: "See open roles" }} />}
          {apps.map(({ a, v }) => {
            const stageIdx = APPLICATION_STAGES.indexOf(a.stage as (typeof APPLICATION_STAGES)[number]);
            const closed = ["rejected", "withdrawn"].includes(a.stage);
            const myInterviews = interviews.filter((i) => i.applicationId === a.id);
            return (
              <Card key={a.id}>
                <CardTitle action={<Status s={a.stage} />}>{v.title}</CardTitle>
                <p className="text-sm text-ink-soft">Reference {a.ref} · applied {formatDate(a.createdAt)}</p>
                {!closed && (
                  <ol className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Application progress">
                    {PUBLIC_STAGES.map((s) => {
                      const reached = APPLICATION_STAGES.indexOf(s) <= stageIdx;
                      return (
                        <li key={s} className="grid gap-1.5">
                          <span aria-hidden className={`h-1.5 rounded-full ${reached ? "bg-navy" : "bg-line"}`} />
                          <span className={`text-xs ${reached ? "font-semibold" : "text-ink-soft"}`}>{humanise(s)}</span>
                        </li>
                      );
                    })}
                  </ol>
                )}
                {myInterviews.map((i) => (
                  <div key={i.id} className="mt-5 rounded-[14px] bg-mist p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">Interview · {i.scheduledAt.replace("T", " at ")}</p>
                      <Status s={i.status} />
                    </div>
                    <p className="mt-1 text-ink-soft">{humanise(i.mode)}{i.location ? ` · ${i.location}` : ""}</p>
                    {["invited", "reschedule_requested"].includes(i.status) && (
                      <ActionForm action={interviewAction} className="mt-3 flex flex-wrap gap-2">
                        <input type="hidden" name="interviewId" value={i.id} />
                        <SubmitButton className="btn btn-ink !min-h-11 text-sm" name="decision" value="accept">Accept</SubmitButton>
                        {i.status === "invited" && <SubmitButton className="btn btn-ghost !min-h-11 text-sm" name="decision" value="reschedule">Ask to reschedule</SubmitButton>}
                      </ActionForm>
                    )}
                  </div>
                ))}
                {!closed && a.stage !== "active" && (
                  <ActionForm action={withdrawApplicationAction} className="mt-4">
                    <input type="hidden" name="applicationId" value={a.id} />
                    <SubmitButton className="text-sm font-semibold text-ink-soft underline" pendingLabel="Withdrawing…">Withdraw application</SubmitButton>
                  </ActionForm>
                )}
              </Card>
            );
          })}
        </div>
        <Card className="h-fit">
          <CardTitle><span id="training">Training</span></CardTitle>
          <p className="mb-4 text-sm text-ink-soft">{doneCount} of {training.length} modules complete.</p>
          <ul className="grid gap-2">
            {training.map((t) => (
              <li key={t.id}>
                <Link href={`/careers/app/training/${t.id}`} className="flex min-h-11 items-center justify-between gap-3 rounded-[14px] px-3 py-2 ring-1 ring-line hover:bg-mist">
                  <span className="text-sm"><span className="font-semibold">{t.title}</span><span className="block text-xs text-ink-soft">{t.summary}</span></span>
                  {t.completed ? <Status s="completed" label="Done" /> : null}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
