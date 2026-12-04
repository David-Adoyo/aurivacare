import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Pill } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input } from "@/components/app/fields";
import { adminArea, adminServiceSetting } from "@/server/actions/admin";
import { families } from "@/config/services";
import { isBookable } from "@/config/business";

export const metadata: Metadata = { title: "Services & areas · Admin", robots: { index: false } };

const kes = (c: number | null | undefined) => (c == null ? "" : String(c / 100));

export default async function AdminSettings() {
  const u = await guard("settings");
  if (!u) return <Forbidden />;
  const db = await getDb();
  const [settings, areas] = await Promise.all([db.select().from(schema.serviceSettings), db.select().from(schema.serviceAreas).orderBy(asc(schema.serviceAreas.name))]);
  const write = can(u.roles, "settings", "write");
  return (
    <>
      <PageHead eyebrow="System" title="Services, rate card and coverage">
        The rate card produces indicative prices that operations confirms. Leave a service blank to keep it &ldquo;price on quote&rdquo;. Instant booking is governed by {"{{LAUNCH_SERVICES}}"}.
      </PageHead>
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardTitle>Rate card (KES)</CardTitle>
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
          <p className="mt-4 text-xs text-ink-soft">The public site&apos;s coverage check reads {"{{SERVICE_AREAS}}"}; this list drives operations and partner matching.</p>
        </Card>
      </div>
    </>
  );
}
