import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select, Textarea, Toggle } from "@/components/app/fields";
import { adminRedirect, adminSeo } from "@/server/actions/admin";

export const metadata: Metadata = { title: "SEO · Admin", robots: { index: false } };

export default async function AdminSeo() {
  const u = await guard("seo");
  if (!u) return <Forbidden />;
  const db = await getDb();
  const [meta, redirects] = await Promise.all([db.select().from(schema.seoMetadata).orderBy(asc(schema.seoMetadata.path)), db.select().from(schema.redirects).orderBy(asc(schema.redirects.from))]);
  const write = can(u.roles, "seo", "write");
  return (
    <>
      <PageHead eyebrow="System" title="SEO manager">Override titles and descriptions per page, and manage redirects. Overrides apply to public pages on the next request.</PageHead>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardTitle>Page overrides</CardTitle>
          <Table empty="No overrides: pages use their built-in titles." head={["Path", "Title", "Description", "Noindex"]} rows={meta.map((m) => [<code key="p">{m.path}</code>, m.title ?? "—", m.description ?? "—", m.noindex ? "Yes" : "No"])} />
          {write && (
            <ActionForm action={adminSeo} resetOnSuccess className="mt-5 grid gap-3 border-t border-line pt-5">
              <Input name="path" label="Path" required placeholder="/services/residential-cleaning" />
              <Input name="title" label="Title" maxLength={70} hint="Up to about 60 characters." />
              <Textarea name="description" label="Meta description" rows={2} maxLength={180} hint="About 150 characters." />
              <Toggle name="noindex" label="Hide from search engines" />
              <SubmitButton>Save override</SubmitButton>
            </ActionForm>
          )}
        </Card>
        <Card>
          <CardTitle>Redirects</CardTitle>
          <Table
            empty="No redirects."
            head={["From", "To", "Code", ""]}
            rows={redirects.map((r) => [
              <code key="f">{r.from}</code>,
              <code key="t">{r.to}</code>,
              r.code,
              write ? <ActionForm key="d" action={adminRedirect}><input type="hidden" name="delete" value={r.from} /><SubmitButton className="text-xs text-danger underline">Remove</SubmitButton></ActionForm> : null,
            ])}
          />
          {write && (
            <ActionForm action={adminRedirect} resetOnSuccess className="mt-5 grid gap-3 border-t border-line pt-5 sm:grid-cols-[1fr_1fr_110px]">
              <Input name="from" label="From" required placeholder="/old-page" />
              <Input name="to" label="To" required placeholder="/new-page" />
              <Select name="code" label="Type" options={[{ value: "301", label: "301" }, { value: "302", label: "302" }]} defaultValue="301" />
              <SubmitButton className="btn btn-ink sm:col-span-3">Add redirect</SubmitButton>
            </ActionForm>
          )}
        </Card>
      </div>
    </>
  );
}
