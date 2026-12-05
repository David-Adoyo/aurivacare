import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Pill } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Checks, Input, Textarea } from "@/components/app/fields";
import { adminArea, adminBusiness, adminServiceSetting } from "@/server/actions/admin";
import { families } from "@/config/services";
import { BUSINESS_FIELDS, missingRequired, REQUIRED_TOKENS } from "@/config/business";
import { getBusiness } from "@/server/business";

export const metadata: Metadata = { title: "Settings · Admin", robots: { index: false } };

const kes = (c: number | null | undefined) => (c == null ? "" : String(c / 100));

export default async function AdminSettings() {
  const u = await guard("settings");
  if (!u) return <Forbidden />;
  const db = await getDb();
  const [settings, areas] = await Promise.all([db.select().from(schema.serviceSettings), db.select().from(schema.serviceAreas).orderBy(asc(schema.serviceAreas.name))]);
  const write = can(u.roles, "settings", "write");
  const b = await getBusiness();
  const isBookable = b.isBookable;
  const missing = missingRequired(b.values);
  const labelOf = new Map(BUSINESS_FIELDS.flatMap((g) => g.fields.map((f) => [f.key, f.label] as const)));
  const launchOptions = families.flatMap((f) => f.services.filter((s) => !s.quoteOnly && !s.regulated).map((s) => ({ value: s.slug, label: s.name })));
  const current = (k: (typeof BUSINESS_FIELDS)[number]["fields"][number]["key"]) => {
    const v = b.values[k];
    return v == null ? "" : Array.isArray(v) ? "" : String(v);
  };
  return (
    <>
      <PageHead eyebrow="System" title="Settings">
        Your business details, instant booking, prices and coverage. Saving updates the public website straight away.
      </PageHead>
      {missing.length > 0 ? (
        <div role="status" className="mb-6 rounded-[14px] border border-dashed border-danger/50 bg-danger/5 px-4 py-3 text-sm">
          <p className="font-semibold">Still needed before launch ({missing.length})</p>
          <p className="mt-1 text-ink-soft">{missing.map((k) => (k === "SERVICE_AREAS" ? "Coverage areas" : labelOf.get(k) ?? k)).join(" · ")}</p>
        </div>
      ) : (
        <p role="status" className="mb-6 rounded-[14px] bg-lime-soft px-4 py-3 text-sm font-semibold">All the details needed for launch are set.</p>
      )}
      <Card className="mb-6">
        <CardTitle>Business details</CardTitle>
        <ActionForm action={adminBusiness} className="grid gap-8">
          {BUSINESS_FIELDS.map((g) => (
            <fieldset key={g.group} disabled={!write} className="grid gap-4 sm:grid-cols-2">
              <legend className="label mb-3 text-ink-soft">{g.group}</legend>
              {g.fields.map((f) => {
                const hint = f.hint;
                const note = REQUIRED_TOKENS.includes(f.key) ? "needed for launch" : undefined;
                if (f.kind === "services")
                  return <Checks key={f.key} name={f.key} label={f.label} hint={hint} options={launchOptions} defaultValues={Array.isArray(b.values.LAUNCH_SERVICES) ? b.values.LAUNCH_SERVICES : []} className="sm:col-span-2" />;
                if (f.kind === "textarea")
                  return <Textarea key={f.key} note={note} name={f.key} label={f.label} hint={hint} defaultValue={current(f.key)} placeholder={f.placeholder} className="sm:col-span-2" />;
                return <Input key={f.key} note={note} name={f.key} label={f.label} hint={hint} defaultValue={current(f.key)} placeholder={f.placeholder} type={f.kind === "number" ? "number" : f.key === "SUPPORT_EMAIL" || f.key === "INFO_EMAIL" ? "email" : "text"} min={f.kind === "number" ? 0 : undefined} max={f.kind === "number" ? 60 : undefined} />;
              })}
            </fieldset>
          ))}
          {write && <SubmitButton className="btn btn-lime w-fit">Save business details</SubmitButton>}
        </ActionForm>
      </Card>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardTitle>Rate card (KES)</CardTitle>
          <p className="-mt-2 mb-4 text-sm text-ink-soft">Indicative prices that operations confirms. Leave a service blank to keep it &ldquo;price on quote&rdquo;.</p>
          <div className="grid gap-5">
            {families.map((f) => (
              <div key={f.slug}>
                <h3 className="mb-2 text-sm font-bold">{f.name}</h3>
                <div className="grid gap-2">
                  {f.services.map((s) => {
                    const r = settings.find((x) => x.slug === s.slug);
                    return (
                      <ActionForm key={s.slug} action={adminServiceSetting} className="grid items-end gap-2 rounded-[14px] bg-mist p-3 sm:grid-cols-[1.4fr_repeat(4,1fr)_auto]">
                        <input type="hidden" name="slug" value={s.slug} />
                        <div className="text-sm">
                          <p className="font-semibold">{s.name}</p>
                          <p className="mt-1 flex gap-1">
                            {s.quoteOnly ? <Pill>Quote only</Pill> : isBookable(s.slug) ? <Pill tone="success">Bookable</Pill> : <Pill>Not launched</Pill>}
                            {s.regulated && <Pill tone="danger">Licensed referral</Pill>}
                          </p>
                          <input type="hidden" name="bookable" value={isBookable(s.slug) ? "on" : ""} />
                        </div>
                        <Input name="base" label="Base" defaultValue={kes(r?.baseCents)} inputMode="decimal" disabled={!write || s.quoteOnly} />
                        <Input name="perBedroom" label="/ bedroom" defaultValue={kes(r?.perBedroomCents)} inputMode="decimal" disabled={!write || s.quoteOnly} />
                        <Input name="perBathroom" label="/ bathroom" defaultValue={kes(r?.perBathroomCents)} inputMode="decimal" disabled={!write || s.quoteOnly} />
                        <Input name="perSqm" label="/ m²" defaultValue={kes(r?.perSqmCents)} inputMode="decimal" disabled={!write || s.quoteOnly} />
                        {write && !s.quoteOnly ? <SubmitButton className="btn btn-ghost !min-h-11 text-xs">Save</SubmitButton> : <span />}
                      </ActionForm>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card className="h-fit">
          <CardTitle>Coverage areas</CardTitle>
          <ul className="mb-5 flex flex-wrap gap-2">
            {areas.map((a) => (
              <li key={a.id}>
                <ActionForm action={adminArea}>
                  <input type="hidden" name="toggle" value={a.id} />
                  <SubmitButton className={`inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold ring-1 ring-inset ${a.active ? "bg-navy text-paper ring-navy" : "text-ink-soft ring-line line-through"}`}>
                    {a.name}{a.isDemo ? " (demo)" : ""}
                  </SubmitButton>
                </ActionForm>
              </li>
            ))}
          </ul>
          {write && (
            <ActionForm action={adminArea} resetOnSuccess className="grid gap-3">
              <Input name="name" label="Add area" required />
              <SubmitButton className="btn btn-ghost">Add</SubmitButton>
            </ActionForm>
          )}
          <p className="mt-4 text-xs text-ink-soft">Active areas power the website&apos;s coverage check, the locations pages, operations and partner matching. Tap an area to switch it off or on.</p>
        </Card>
      </div>
    </>
  );
}
