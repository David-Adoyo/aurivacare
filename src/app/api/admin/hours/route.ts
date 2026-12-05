import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { audit } from "@/server/audit";
import { hoursReport } from "@/server/services/scheduling";
import { decimalHours, period } from "@/lib/hours";
import { todayNairobi } from "@/lib/format";

const cell = (v: string | number) => {
  const s = String(v);
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; // no spreadsheet formulas
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** CSV of assigned vs worked hours per employee for a period, with cumulative totals. */
export async function GET(req: Request) {
  const u = await requireStaff();
  if (!can(u.roles, "scheduling", "export")) return new Response("Forbidden", { status: 403 });
  const q = new URL(req.url).searchParams;
  const per = period(q.get("p") ?? undefined, todayNairobi(), q.get("from") ?? undefined, q.get("to") ?? undefined);
  const r = await hoursReport(per.from, per.to);
  const head = ["employee_no", "name", "status", "period_from", "period_to", "assigned_hours", "worked_hours", "shifts", "completed", "no_shows", "awaiting_hours", "cumulative_assigned_hours", "cumulative_worked_hours"];
  const lines = r.rows.map((x) =>
    [x.employeeNo, x.name, x.status, per.from, per.to, decimalHours(x.period.assigned), decimalHours(x.period.worked), x.period.shifts, x.period.completed, x.period.noShows, x.period.awaiting, decimalHours(x.cumulative.assigned), decimalHours(x.cumulative.worked)].map(cell).join(","),
  );
  await audit(u, "export", "hours", null, { from: per.from, to: per.to, rows: r.rows.length });
  return new Response([head.join(","), ...lines].join("\n") + "\n", {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="auvira-hours-${per.from}-to-${per.to}.csv"`, "Cache-Control": "no-store" },
  });
}
