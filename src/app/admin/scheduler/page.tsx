import type { Metadata } from "next";
import Link from "next/link";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, Empty, PageHead } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select } from "@/components/app/fields";
import { addShiftAction } from "@/server/actions/scheduling";
import { employeesWithNames, shiftsBetween } from "@/server/services/scheduling";
import { addDays, assignedMinutes, awaitingHours, formatMinutes, isDate, mondayOf, totals, weekDays, workedMinutes } from "@/lib/hours";
import { todayNairobi } from "@/lib/format";
import { kenyaAreas } from "@/config/services";

export const metadata: Metadata = { title: "Scheduler · Admin", robots: { index: false } };

const CHIP: Record<string, string> = {
  scheduled: "bg-sky/35 ring-sky",
  in_progress: "bg-lime-soft ring-lime-deep",
  completed: "bg-success-soft ring-success/25",
  no_show: "bg-danger-soft ring-danger/25",
  cancelled: "bg-mist text-ink-soft line-through ring-line",
};

const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export default async function Scheduler({ searchParams }: { searchParams: Promise<{ week?: string; date?: string; employee?: string }> }) {
  const u = await guard("scheduling");
  if (!u) return <Forbidden />;
  const sp = await searchParams;
  const today = todayNairobi();
  const monday = mondayOf(isDate(sp.week) ? sp.week : today);
  const days = weekDays(monday);
  const [emps, shifts] = await Promise.all([employeesWithNames(), shiftsBetween(days[0], days[6])]);
  const writable = can(u.roles, "scheduling", "write");
  const active = emps.filter(({ e }) => e.status !== "terminated" && e.status !== "inactive");
  const listed = emps.filter(({ e }) => active.some((a) => a.e.id === e.id) || shifts.some((s) => s.employeeId === e.id));
  const week = totals(shifts, today);
  return (
    <>
      <PageHead
        eyebrow="Workforce"
        title="Scheduler"
        actions={<Link href="/admin/hours" className="btn btn-ghost !min-h-11 text-sm">Hours report</Link>}
      >
        Assign shifts to employees week by week. Employees see their shifts in their portal and clock in and out there.
      </PageHead>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Week" className="flex items-center gap-2">
          <Link href={`/admin/scheduler?week=${addDays(monday, -7)}`} className="btn btn-ghost !min-h-10 !px-3 text-sm" aria-label="Previous week">←</Link>
          <p className="min-w-[13rem] text-center font-semibold">{dayLabel(days[0])} – {dayLabel(days[6])}</p>
          <Link href={`/admin/scheduler?week=${addDays(monday, 7)}`} className="btn btn-ghost !min-h-10 !px-3 text-sm" aria-label="Next week">→</Link>
          {monday !== mondayOf(today) && <Link href="/admin/scheduler" className="text-sm underline">This week</Link>}
        </nav>
        <p className="text-sm text-ink-soft">
          Week: <span className="font-semibold text-ink">{formatMinutes(week.assigned)}</span> assigned · <span className="font-semibold text-ink">{formatMinutes(week.worked)}</span> worked · {week.shifts} shift{week.shifts === 1 ? "" : "s"}
          {week.awaiting > 0 && <> · <span className="font-semibold text-danger">{week.awaiting} awaiting hours</span></>}
        </p>
      </div>

      {listed.length === 0 ? (
        <Empty title="No employees yet" cta={{ href: "/admin/recruitment", label: "Go to recruitment" }}>
          Hire an applicant in Recruitment and they appear here, ready to schedule.
        </Empty>
      ) : (
        <div className="no-scrollbar -mx-[var(--gutter)] mb-8 overflow-x-auto px-[var(--gutter)] lg:mx-0 lg:px-0">
          <table className="w-full min-w-[1100px] border-separate border-spacing-0 rounded-[20px] bg-paper text-sm ring-1 ring-line">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 w-48 rounded-tl-[20px] border-b border-line bg-paper px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-soft">Employee</th>
                {days.map((d) => (
                  <th key={d} scope="col" className={`border-b border-l border-line px-2 py-3 text-left text-xs font-semibold uppercase tracking-wide ${d === today ? "bg-lime-soft text-ink" : "text-ink-soft"}`}>
                    {dayLabel(d)}
                  </th>
                ))}
                <th scope="col" className="w-32 rounded-tr-[20px] border-b border-l border-line px-3 py-3 text-right text-xs font-semibold uppercase tracking-wide text-ink-soft">Week</th>
              </tr>
            </thead>
            <tbody>
              {listed.map(({ e, name }) => {
                const mine = shifts.filter((s) => s.employeeId === e.id);
                const t = totals(mine, today);
                return (
                  <tr key={e.id}>
                    <th scope="row" className="sticky left-0 z-10 border-b border-line/70 bg-paper px-4 py-3 text-left align-top font-normal">
                      <p className="font-semibold">{name ?? "—"}</p>
                      <p className="text-xs text-ink-soft">{e.employeeNo}</p>
                    </th>
                    {days.map((d) => (
                      <td key={d} className={`border-b border-l border-line/70 p-1.5 align-top ${d === today ? "bg-lime-soft/30" : ""}`}>
                        <div className="grid gap-1.5">
                          {mine
                            .filter((s) => s.date === d)
                            .map((s) => (
                              <Link key={s.id} href={`/admin/scheduler/${s.id}`} className={`block rounded-[10px] px-2 py-1.5 text-xs ring-1 ring-inset hover:shadow-[var(--shadow-soft)] ${CHIP[s.status] ?? CHIP.scheduled}`}>
                                <span className="block font-semibold">{s.start}–{s.end}</span>
                                <span className="block truncate">{s.area}</span>
                                <span className="block text-[11px] opacity-80">
                                  {s.status === "completed" ? `${formatMinutes(workedMinutes(s))} worked` : s.status === "scheduled" || s.status === "in_progress" ? (awaitingHours(s, today) ? "Needs hours" : formatMinutes(assignedMinutes(s))) : s.status.replace("_", "-")}
                                </span>
                              </Link>
                            ))}
                          {writable && e.status !== "terminated" && d >= today && (
                            <Link href={`/admin/scheduler?week=${monday}&date=${d}&employee=${e.id}#add`} className="block rounded-[10px] px-2 py-1 text-center text-xs text-ink-soft hover:bg-mist" aria-label={`Add shift for ${name ?? e.employeeNo} on ${d}`}>+</Link>
                          )}
                        </div>
                      </td>
                    ))}
                    <td className="border-b border-l border-line/70 px-3 py-3 text-right align-top">
                      <p className="font-semibold">{formatMinutes(t.assigned)}</p>
                      <p className="text-xs text-ink-soft">assigned</p>
                      <p className="mt-1 font-semibold">{formatMinutes(t.worked)}</p>
                      <p className="text-xs text-ink-soft">worked</p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {writable && active.length > 0 && (
        <Card>
          <div id="add" className="scroll-mt-24" />
          <CardTitle>Add a shift</CardTitle>
          <ActionForm action={addShiftAction} resetOnSuccess className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select name="employeeId" label="Employee" required defaultValue={sp.employee ?? ""} options={active.map(({ e, name }) => ({ value: e.id, label: `${e.employeeNo} · ${name ?? ""}` }))} />
            <Input name="date" type="date" label="Date" required defaultValue={isDate(sp.date) ? sp.date : ""} min={today} />
            <Input name="start" type="time" label="Start" required defaultValue="08:00" />
            <Input name="end" type="time" label="End" required defaultValue="17:00" />
            <Select name="area" label="Area" required options={kenyaAreas} />
            <Input name="breakMinutes" type="number" label="Break (minutes)" min={0} max={240} step={5} defaultValue={60} />
            <Input name="notes" label="Notes" placeholder="Client, access, equipment…" className="lg:col-span-2" />
            <SubmitButton className="btn btn-ink self-end">Add shift</SubmitButton>
          </ActionForm>
        </Card>
      )}
    </>
  );
}
