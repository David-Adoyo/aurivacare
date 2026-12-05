import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Status, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Checks, Input, Select, Textarea, Toggle } from "@/components/app/fields";
import { adminSaveVacancy } from "@/server/actions/admin";
import { kenyaAreas } from "@/config/services";
import { formatDate, humanise } from "@/lib/format";

export const metadata: Metadata = { title: "Vacancies · Admin", robots: { index: false } };

export default async function AdminVacancies({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  if (!(await guard("vacancies"))) return <Forbidden />;
  const { edit } = await searchParams;
  const db = await getDb();
  const rows = await db.select().from(schema.vacancies).orderBy(desc(schema.vacancies.createdAt));
  const [v] = edit ? await db.select().from(schema.vacancies).where(eq(schema.vacancies.id, edit)) : [];
  return (
    <>
      <PageHead eyebrow="People" title="Vacancies">Only publish real, approved roles. The careers page shows an honest &ldquo;no openings&rdquo; state when nothing is open.</PageHead>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_520px]">
        <Card className="h-fit">
          <Table
            head={["Title", "Type", "Posted", "Status", ""]}
            rows={rows.map((r) => [
              <span key="t" className="font-semibold">{r.title}{r.isDemo && <span className="ml-1 text-[10px] font-bold uppercase text-ink-soft">demo</span>}</span>,
              humanise(r.employmentType.toLowerCase()),
              r.postedAt ? formatDate(r.postedAt) : "—",
              <Status key="s" s={r.status} />,
              <Link key="e" className="text-sm underline" href={`/admin/vacancies?edit=${r.id}`}>Edit</Link>,
            ])}
          />
        </Card>
        <Card>
          <CardTitle action={v && <Link className="text-sm underline" href="/admin/vacancies">New instead</Link>}>{v ? `Edit: ${v.title}` : "New vacancy"}</CardTitle>
          <ActionForm key={v?.id ?? "new"} action={adminSaveVacancy} className="grid gap-4">
            {v && <input type="hidden" name="id" value={v.id} />}
            <Input name="title" label="Job title" required defaultValue={v?.title} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input name="slug" label="URL slug" defaultValue={v?.slug} hint="Leave blank to generate from the title." />
              <Select name="employmentType" label="Type" required defaultValue={v?.employmentType ?? "FULL_TIME"} options={[{ value: "FULL_TIME", label: "Full time" }, { value: "PART_TIME", label: "Part time" }, { value: "TEMPORARY", label: "Temporary" }]} />
              <Select name="status" label="Status" required defaultValue={v?.status ?? "draft"} options={[{ value: "draft", label: "Draft" }, { value: "open", label: "Open (public)" }, { value: "closed", label: "Closed" }]} />
              <Input name="closesAt" type="date" label="Closes" defaultValue={v?.closesAt ?? undefined} />
            </div>
            <Checks name="areas" label="Areas" options={kenyaAreas.slice(0, 16)} defaultValues={v?.areas} />
            <Textarea name="summary" label="Summary" required defaultValue={v?.summary} rows={3} />
            <Textarea name="responsibilities" label="Responsibilities (one per line)" required defaultValue={v?.responsibilities} />
            <Textarea name="requirements" label="Requirements (one per line)" required defaultValue={v?.requirements} />
            <Input name="payText" label="Pay" defaultValue={v?.payText ?? undefined} hint="Only once the pay has been approved. Leave blank otherwise." />
            <Toggle name="requiresReferences" label="References required" defaultChecked={v?.requiresReferences} />
            <SubmitButton className="btn btn-lime">Save vacancy</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
