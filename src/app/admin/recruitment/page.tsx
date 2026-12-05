import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select } from "@/components/app/fields";
import { adminShift } from "@/server/actions/admin";
import { APPLICATION_STAGES } from "@/lib/states";
import { formatDate, humanise } from "@/lib/format";
import { kenyaAreas } from "@/config/services";

export const metadata: Metadata = { title: "Recruitment · Admin", robots: { index: false } };

export default async function AdminRecruitment({ searchParams }: { searchParams: Promise<{ vacancy?: string }> }) {
  if (!(await guard("recruitment"))) return <Forbidden />;
  const { vacancy } = await searchParams;
  const db = await getDb();
  const [apps, vacancies, employees, shifts] = await Promise.all([
    db.select({ a: schema.jobApplications, v: schema.vacancies }).from(schema.jobApplications).innerJoin(schema.vacancies, eq(schema.vacancies.id, schema.jobApplications.vacancyId)).where(vacancy ? eq(schema.jobApplications.vacancyId, vacancy) : undefined).orderBy(desc(schema.jobApplications.createdAt)),
    db.select().from(schema.vacancies),
    db.select({ e: schema.employees, u: schema.users }).from(schema.employees).innerJoin(schema.users, eq(schema.users.id, schema.employees.userId)),
    db.select().from(schema.shifts).orderBy(desc(schema.shifts.date)).limit(20),
  ]);
  const columns = [...APPLICATION_STAGES.slice(0, 8), "rejected"] as const;
  return (
    <>
      <PageHead eyebrow="People" title="Applicant tracking">Only recruitment staff and super admins can see applicant data.</PageHead>
      <nav aria-label="Vacancy filter" className="no-scrollbar mb-4 flex gap-1 overflow-x-auto">
        <Link href="/admin/recruitment" className={`inline-flex min-h-10 shrink-0 items-center rounded-full px-3.5 text-sm font-medium ${!vacancy ? "bg-navy text-paper" : "bg-paper ring-1 ring-line"}`}>All vacancies</Link>
        {vacancies.map((v) => (
          <Link key={v.id} href={`/admin/recruitment?vacancy=${v.id}`} className={`inline-flex min-h-10 shrink-0 items-center rounded-full px-3.5 text-sm font-medium ${vacancy === v.id ? "bg-navy text-paper" : "bg-paper ring-1 ring-line"}`}>{v.title}</Link>
        ))}
      </nav>
      <div className="no-scrollbar -mx-[var(--gutter)] mb-8 overflow-x-auto px-[var(--gutter)] lg:mx-0 lg:px-0">
        <div className="grid min-w-[1400px] grid-cols-9 gap-3">
          {columns.map((c) => {
            const items = apps.filter(({ a }) => a.stage === c);
            return (
              <section key={c} aria-label={humanise(c)} className="rounded-[20px] bg-paper/70 p-2 ring-1 ring-line">
                <h2 className="flex items-center justify-between px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">{humanise(c)} <span>{items.length}</span></h2>
                <ul className="grid gap-2">
                  {items.map(({ a, v }) => (
                    <li key={a.id}>
                      <Link href={`/admin/recruitment/${a.id}`} className="block rounded-[14px] bg-paper p-3 text-sm ring-1 ring-line hover:shadow-[var(--shadow-soft)]">
                        <p className="font-semibold">{a.fullName}</p>
                        <p className="text-xs text-ink-soft">{v.title}</p>
                        <p className="mt-1 text-xs text-ink-soft">{a.experienceYears} yrs · {formatDate(a.createdAt)}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardTitle>Employees</CardTitle>
          <Table empty="Hired applicants appear here." head={["No.", "Name", "Start", "Status"]} rows={employees.map(({ e, u }) => [e.employeeNo, u.name ?? "—", e.startDate ?? "—", humanise(e.status)])} />
        </Card>
        <Card>
          <CardTitle action={<Link href="/admin/scheduler" className="text-sm underline">Open scheduler</Link>}>Shifts</CardTitle>
          {employees.length > 0 && (
            <ActionForm action={adminShift} resetOnSuccess className="mb-5 grid gap-3 sm:grid-cols-3">
              <Select name="employeeId" label="Employee" required options={employees.map(({ e, u }) => ({ value: e.id, label: `${e.employeeNo} · ${u.name ?? ""}` }))} />
              <Input name="date" type="date" label="Date" required />
              <Select name="area" label="Area" required options={kenyaAreas} />
              <Input name="start" type="time" label="Start" required />
              <Input name="end" type="time" label="End" required />
              <Input name="breakMinutes" type="number" label="Break (minutes)" min={0} max={240} step={5} defaultValue={0} />
              <SubmitButton className="btn btn-ink self-end">Add shift</SubmitButton>
            </ActionForm>
          )}
          <Table empty="No shifts yet." head={["Date", "Time", "Area", "Status"]} rows={shifts.map((s) => [<Link key="d" href={`/admin/scheduler/${s.id}`} className="underline">{s.date}</Link>, `${s.start}–${s.end}`, s.area, humanise(s.status)])} />
        </Card>
      </div>
    </>
  );
}
