import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { requireRole } from "@/server/auth/session";
import { Card, CardTitle, PageHead } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select, Toggle } from "@/components/app/fields";
import { addProperty, removeProperty, requestDeletion, updatePreferences } from "@/server/actions/customer";
import { propertyTypes } from "@/config/services";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };

export default async function Settings() {
  const u = await requireRole("customer", "/account/settings");
  const db = await getDb();
  const [props, [me]] = await Promise.all([
    db.select().from(schema.customerProperties).where(eq(schema.customerProperties.userId, u.id)),
    db.select().from(schema.users).where(eq(schema.users.id, u.id)),
  ]);
  return (
    <>
      <PageHead eyebrow="Settings" title="Your details and privacy" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>Profile and notifications</CardTitle>
          <ActionForm action={updatePreferences} className="grid gap-4">
            <Input name="name" label="Name" defaultValue={u.name ?? ""} />
            <Toggle name="notifySms" label="Text me booking updates" defaultChecked={u.notifySms} />
            <Toggle name="notifyEmail" label="Email me booking updates and receipts" defaultChecked={u.notifyEmail} />
            <SubmitButton>Save</SubmitButton>
          </ActionForm>
        </Card>
        <Card>
          <CardTitle>Saved addresses</CardTitle>
          <ul className="mb-5 grid gap-2">
            {props.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 rounded-[14px] bg-mist px-4 py-3 text-sm">
                <span><span className="font-semibold">{p.label}</span> · {p.address}, {p.area}</span>
                <form action={removeProperty}>
                  <input type="hidden" name="id" value={p.id} />
                  <button className="text-sm font-semibold text-danger underline">Remove</button>
                </form>
              </li>
            ))}
          </ul>
          <ActionForm action={addProperty} resetOnSuccess className="grid gap-4 sm:grid-cols-2">
            <Input name="label" label="Name" required placeholder="Home" />
            <Select name="propertyType" label="Type" options={propertyTypes} />
            <Input name="area" label="Area" required />
            <Input name="address" label="Address" required />
            <SubmitButton className="btn btn-ghost sm:col-span-2">Add address</SubmitButton>
          </ActionForm>
        </Card>
        <Card>
          <CardTitle>Your data</CardTitle>
          <p className="text-sm text-ink-soft">Under Kenya&apos;s Data Protection Act you can download or erase your personal data.</p>
          <a download href="/api/account/export" className="btn btn-ghost mt-4 !min-h-11 text-sm">Download my data (JSON)</a>
        </Card>
        <Card>
          <CardTitle>Delete account</CardTitle>
          {me?.deletionRequestedAt ? (
            <p className="text-sm">Deletion requested. We will complete it within 30 days.</p>
          ) : (
            <ActionForm action={requestDeletion} className="grid gap-4">
              <p className="text-sm text-ink-soft">We erase your data within 30 days, except records the law requires us to keep, such as tax invoices.</p>
              <Input name="confirm" label="Type DELETE to confirm" required autoComplete="off" />
              <SubmitButton className="btn btn-ghost !text-danger">Request deletion</SubmitButton>
            </ActionForm>
          )}
        </Card>
      </div>
    </>
  );
}
