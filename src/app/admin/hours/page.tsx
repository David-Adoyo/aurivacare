import type { Metadata } from "next";
import Link from "next/link";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Status, Table } from "@/components/app/ui";
import { hoursReport } from "@/server/services/scheduling";
import { formatMinutes, period } from "@/lib/hours";
import { todayNairobi } from "@/lib/format";

export const metadata: Metadata = { title: "Hours · Admin", robots: { index: false } };

const PRESETS = [
  ["week", "This week"],
  ["last_week", "Last week"],
  ["month", "This month"],
  ["last_month", "Last month"],
] as const;

const pct = (worked: number, assigned: number) => (assigned ? `${Math.round((worked / assigned) * 100)}%` : "—");

export default async function Hours({ searchParams }: { searchParams: Promise<{ p?: string; from?: string; to?: string }> }) {
  const u = await guard("scheduling");
  if (!u) return <Forbidden />;
  const sp = await searchParams;
  const per = period(sp.p, todayNairobi(), sp.from, sp.to);
  const r = await hoursReport(per.from, per.to);
  const qs = new URLSearchParams({ p: per.key, ...(per.key === "custom" ? { from: per.from, to: per.to } : {}) }).toString();
  const tiles: [string, string, string?][] = [
    ["Hours assigned", formatMinutes(r.period.assigned), per.label],
    ["Hours worked", formatMinutes(r.period.worked), `${pct(r.period.worked, r.period.assigned)} of assigned`],
    ["Shifts", String(r.period.shifts), `${r.period.completed} completed · ${r.period.noShows} no-show`],
    ["Awaiting hours", String(r.period.awaiting), "Past shifts with nothing recorded"],
  ];
  return (
    <>
      <PageHead
        eyebrow="Workforce"
        title="Employee hours"
        actions={
          <>
            <Link href="/admin/scheduler" className="btn btn-ghost !min-h-11 text-sm">Scheduler</Link>
            {can(u.roles, "scheduling", "export") && <a href={`/api/admin/hours?${qs}`} className="btn btn-ink !min-h-11 text-sm">Download CSV</a>}
          </>
        }
      >
        Hours assigned through the scheduler against hours actually worked (clock-in/out or recorded by a manager), with each employee&apos;s running total since they started.
      </PageHead>

      <nav aria-label="Period" className="no-scrollbar mb-3 flex flex-wrap gap-1">
        {PRESETS.map(([k, label]) => (
          <Link key={k} href={`/admin/hours?p=${k}`} className={`inline-flex min-h-10 shrink-0 items-center rounded-full px-3.5 text-sm font-medium ${per.key === k ? "bg-navy text-paper" : "bg-paper ring-1 ring-line"}`}>{label}</Link>
        ))}
      </nav>
      <form className="mb-6 flex flex-wrap items-end gap-2 text-sm" action="/admin/hours">
        <input type="hidden" name="p" value="custom" />
        <label className="grid gap-1">From<input type="date" name="from" defaultValue={per.from} className="rounded-[12px] border border-line bg-paper px-3 py-2" /></label>
        <label className="grid gap-1">To<input type="date" name="to" defaultValue={per.to} className="rounded-[12px] border border-line bg-paper px-3 py-2" /></label>
        <button className="btn btn-ghost !min-h-10 text-sm">Show</button>
        <span className="ml-2 self-center text-ink-soft">{per.from} to {per.to}</span>
      </form>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(([k, v, hint]) => (
          <div key={k} className="rounded-[20px] bg-paper p-5 ring-1 ring-line">
            <p className="text-sm text-ink-soft">{k}</p>
            <p className="display mt-2 text-[2.4rem] leading-none">{v}</p>
            {hint && <p className="mt-2 text-xs text-ink-soft">{hint}</p>}
          </div>
        ))}
      </div>

      <Card>
        <CardTitle action={<span className="text-sm text-ink-soft">All time: {formatMinutes(r.cumulative.assigned)} assigned · {formatMinutes(r.cumulative.worked)} worked</span>}>By employee</CardTitle>
        <Table
          empty="No employees yet. Hire an applicant in Recruitment first."
          head={["Employee", "Status", "Assigned", "Worked", "Worked %", "Shifts", "No-shows", "Awaiting", "Cumulative assigned", "Cumulative worked"]}
          rows={r.rows.map((x) => [
            <span key="n"><span className="font-semibold">{x.name}</span><br /><span className="text-xs text-ink-soft">{x.employeeNo}</span></span>,
            <Status key="s" s={x.status} />,
            formatMinutes(x.period.assigned),
            <span key="w" className="font-semibold">{formatMinutes(x.period.worked)}</span>,
            pct(x.period.worked, x.period.assigned),
            x.period.shifts,
            x.period.noShows || "—",
            x.period.awaiting ? <span key="a" className="font-semibold text-danger">{x.period.awaiting}</span> : "—",
            formatMinutes(x.cumulative.assigned),
            <span key="c" className="font-semibold">{formatMinutes(x.cumulative.worked)}</span>,
          ])}
        />
      </Card>
    </>
  );
}
