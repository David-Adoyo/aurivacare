import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, DL, PageHead, Status } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select } from "@/components/app/fields";
import { recordHoursAction, shiftStatusAction, updateShiftAction } from "@/server/actions/scheduling";
import { employeesWithNames, getShift } from "@/server/services/scheduling";
import { assignedMinutes, awaitingHours, formatMinutes, mondayOf, workedMinutes } from "@/lib/hours";
import { formatDate, todayNairobi } from "@/lib/format";
import { kenyaAreas } from "@/config/services";

export const metadata: Metadata = { title: "Shift · Admin", robots: { index: false } };

const nairobiTime = (d: Date | null) => (d ? new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Nairobi" }) : "");

export default async function ShiftPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await guard("scheduling");
  if (!u) return <Forbidden />;
  const { id } = await params;
  const row = await getShift(id);
  if (!row) notFound();
  const { s, e, name } = row;
  const today = todayNairobi();
  const writable = can(u.roles, "scheduling", "write");
  const emps = writable ? await employeesWithNames() : [];
  const editable = writable && (s.status === "scheduled" || s.status === "in_progress");
  const canRecord = writable && s.status !== "cancelled" && s.date <= today;
  return (
    <>
      <PageHead
        eyebrow={<Link href={`/admin/scheduler?week=${mondayOf(s.date)}`} className="hover:underline">← Scheduler</Link>}
        title={`${name ?? e.employeeNo} · ${formatDate(s.date)}`}
        actions={<Status s={s.status} />}
      />
      {awaitingHours(s, today) && <p className="mb-6 rounded-[14px] border border-dashed border-danger/50 bg-danger/5 px-4 py-3 text-sm"><span className="font-semibold">This shift has passed with no hours recorded.</span> Record the hours worked, or mark it as a no-show.</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>Shift</CardTitle>
          <DL
            items={[
              ["Employee", `${name ?? "—"} (${e.employeeNo})`],
              ["Date", formatDate(s.date)],
              ["Planned", `${s.start}–${s.end}${s.breakMinutes ? `, ${s.breakMinutes} min break` : ""}`],
              ["Area", s.area],
              ["Hours assigned", formatMinutes(assignedMinutes(s))],
              ["Clocked", s.clockInAt ? `${nairobiTime(s.clockInAt)}–${s.clockOutAt ? nairobiTime(s.clockOutAt) : "still in"}` : "—"],
              ["Hours worked", s.clockOutAt ? `${formatMinutes(workedMinutes(s))}${s.hoursSource === "manual" ? " (recorded by a manager)" : " (clock)"}` : "—"],
              ["Notes", s.notes || "—"],
            ]}
          />
          {writable && (
            <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
              {s.status !== "completed" && s.status !== "cancelled" && (
                <ActionForm action={shiftStatusAction}>
                  <input type="hidden" name="id" value={s.id} />
                  <SubmitButton name="status" value="cancelled" className="btn btn-ghost !min-h-11 text-sm">Cancel shift</SubmitButton>
                </ActionForm>
              )}
              {s.date <= today && (s.status === "scheduled" || s.status === "in_progress") && (
                <ActionForm action={shiftStatusAction}>
                  <input type="hidden" name="id" value={s.id} />
                  <SubmitButton name="status" value="no_show" className="btn btn-ghost !min-h-11 text-sm">Mark no-show</SubmitButton>
                </ActionForm>
              )}
              {(s.status === "cancelled" || s.status === "no_show") && (
                <ActionForm action={shiftStatusAction}>
                  <input type="hidden" name="id" value={s.id} />
                  <SubmitButton name="status" value="scheduled" className="btn btn-ghost !min-h-11 text-sm">Reopen shift</SubmitButton>
                </ActionForm>
              )}
            </div>
          )}
        </Card>
        <div className="grid gap-6">
          {canRecord && (
            <Card>
              <CardTitle>{s.status === "completed" ? "Correct hours worked" : "Record hours worked"}</CardTitle>
              <ActionForm action={recordHoursAction} className="grid gap-3 sm:grid-cols-3">
                <input type="hidden" name="id" value={s.id} />
                <Input name="start" type="time" label="Started" required defaultValue={nairobiTime(s.clockInAt) || s.start} />
                <Input name="end" type="time" label="Finished" required defaultValue={nairobiTime(s.clockOutAt) || s.end} />
                <Input name="breakMinutes" type="number" label="Break (min)" min={0} max={240} step={5} defaultValue={s.breakMinutes} />
                <Input name="notes" label="Note" className="sm:col-span-2" placeholder="Reason for any change" />
                <SubmitButton className="btn btn-ink self-end">Save hours</SubmitButton>
              </ActionForm>
            </Card>
          )}
          {editable && (
            <Card>
              <CardTitle>Reschedule</CardTitle>
              <ActionForm action={updateShiftAction} className="grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="id" value={s.id} />
                <Select name="employeeId" label="Employee" required defaultValue={s.employeeId} options={emps.map(({ e: x, name: n }) => ({ value: x.id, label: `${x.employeeNo} · ${n ?? ""}` }))} />
                <Input name="date" type="date" label="Date" required defaultValue={s.date} />
                <Input name="start" type="time" label="Start" required defaultValue={s.start} />
                <Input name="end" type="time" label="End" required defaultValue={s.end} />
                <Select name="area" label="Area" required defaultValue={s.area} options={kenyaAreas.includes(s.area as (typeof kenyaAreas)[number]) ? kenyaAreas : [s.area, ...kenyaAreas]} />
                <Input name="breakMinutes" type="number" label="Break (minutes)" min={0} max={240} step={5} defaultValue={s.breakMinutes} />
                <Input name="notes" label="Notes" defaultValue={s.notes ?? ""} className="sm:col-span-2" />
                <SubmitButton className="btn btn-ink">Save changes</SubmitButton>
              </ActionForm>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
