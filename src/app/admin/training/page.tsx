import type { Metadata } from "next";
import { asc, count, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Textarea } from "@/components/app/fields";
import { adminSaveModule } from "@/server/actions/admin";

export const metadata: Metadata = { title: "Training · Admin", robots: { index: false } };

export default async function AdminTraining() {
  if (!(await guard("training"))) return <Forbidden />;
  const db = await getDb();
  const rows = await db
    .select({ m: schema.trainingModules, done: count(schema.trainingCompletions.userId) })
    .from(schema.trainingModules)
    .leftJoin(schema.trainingCompletions, eq(schema.trainingCompletions.moduleId, schema.trainingModules.id))
    .groupBy(schema.trainingModules.id)
    .orderBy(asc(schema.trainingModules.position));
  return (
    <>
      <PageHead eyebrow="People" title="Training modules" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_460px]">
        <Card className="h-fit">
          <Table head={["#", "Module", "Completions"]} rows={rows.map(({ m, done }) => [m.position, <span key="t"><span className="font-semibold">{m.title}</span><span className="block text-xs text-ink-soft">{m.summary}</span></span>, done])} />
        </Card>
        <Card>
          <CardTitle>Add module</CardTitle>
          <ActionForm action={adminSaveModule} resetOnSuccess className="grid gap-4">
            <Input name="title" label="Title" required />
            <Input name="summary" label="Summary" />
            <Input name="position" label="Order" inputMode="numeric" />
            <Textarea name="body" label="Content (blank line between paragraphs)" required rows={8} />
            <SubmitButton>Add module</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
