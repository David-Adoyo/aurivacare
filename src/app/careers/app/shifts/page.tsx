import type { Metadata } from "next";
import { requireRole } from "@/server/auth/session";
import { myShifts } from "@/server/services/scheduling";
import { clockAction } from "@/server/actions/scheduling";
import { Card, CardTitle, Empty, PageHead, Status } from "@/components/app/ui";
import { addDays, assignedMinutes, formatMinutes, workedMinutes } from "@/lib/hours";
import { formatDate, todayNairobi } from "@/lib/format";

export const metadata: Metadata = { title: "My shifts", robots: { index: false } };

export default async function MyShifts({ searchParams }: { searchParams: Promise<{ clocked?: string; error?: string }> }) {
  const u = await requireRole("employee", "/careers/app/shifts");
  const sp = await searchParams;
  const today = todayNairobi();
  const data = await myShifts(u.id, addDays(today, -14), addDays(today, 28));
  if (!data) return <Empty title="No employee record yet">Once you are hired, your shifts appear here.</Empty>;
  const upcoming = data.shifts.filter((s) => s.date >= today);
  const past = data.shifts.filter((s) => s.date < today).reverse();
  const c = data.cumulative;
  return (
    <>
      <PageHead eyebrow={`Employee ${data.employee.employeeNo}`} title="My shifts">
        Clock in when you arrive and clock out when you leave. Your hours are worked out from these times.
      </PageHead>
      {sp.clocked && <p role="status" className="mb-6 rounded-[14px] bg-lime px-4 py-3 text-sm font-semibold">Clocked {sp.clocked === "out" ? "out. Thank you." : "in. Have a good shift."}</p>}
      {sp.error && <p role="alert" className="mb-6 rounded-[14px] bg-danger/10 px-4 py-3 text-sm text-danger">{sp.error}</p>}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          ["Hours assigned (all time)", formatMinutes(c.assigned)],
          ["Hours worked (all time)", formatMinutes(c.worked)],
          ["Shifts completed", String(c.completed)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-[20px] bg-paper p-5 ring-1 ring-line">
            <p className="text-sm text-ink-soft">{k}</p>
            <p className="display mt-2 text-[2.2rem] leading-none">{v}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>Upcoming</CardTitle>
          {upcoming.length ? (
            <ul className="grid gap-3">
              {upcoming.map((s) => (
                <li key={s.id} className="rounded-[14px] p-4 ring-1 ring-line">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{s.date === today ? "Today" : formatDate(s.date)} · {s.start}–{s.end}</p>
                    <Status s={s.status} />
                  </div>
                  <p className="mt-1 text-sm text-ink-soft">{s.area}{s.breakMinutes ? ` · ${s.breakMinutes} min break` : ""} · {formatMinutes(assignedMinutes(s))}</p>
                  {s.notes && <p className="mt-1 text-sm">{s.notes}</p>}
                  {s.date === today && (s.status === "scheduled" || s.status === "in_progress") && (
                    <form action={clockAction} className="mt-3">
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="do" value={s.status === "scheduled" ? "in" : "out"} />
                      <button className="btn btn-ink !min-h-11 text-sm">{s.status === "scheduled" ? "Clock in" : "Clock out"}</button>
                      {s.clockInAt && <span className="ml-3 text-sm text-ink-soft">In at {formatDate(s.clockInAt, true)}</span>}
                    </form>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">No upcoming shifts. Your manager will add them here.</p>
          )}
        </Card>
        <Card>
          <CardTitle>Last two weeks</CardTitle>
          {past.length ? (
            <ul className="grid gap-2 text-sm">
              {past.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-2">
                  <span>{formatDate(s.date)} · {s.start}–{s.end} · {s.area}</span>
                  <span className="flex items-center gap-2">{s.status === "completed" && <span className="font-semibold">{formatMinutes(workedMinutes(s))}</span>}<Status s={s.status} /></span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">Nothing yet.</p>
          )}
        </Card>
      </div>
    </>
  );
}
