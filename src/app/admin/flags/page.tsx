import type { Metadata } from "next";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Status } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { adminFlag } from "@/server/actions/admin";

export const metadata: Metadata = { title: "Feature flags · Admin", robots: { index: false } };

export default async function AdminFlags() {
  const u = await guard("flags");
  if (!u) return <Forbidden />;
  const db = await getDb();
  const flags = await db.select().from(schema.featureFlags);
  return (
    <>
      <PageHead eyebrow="System" title="Feature flags" />
      <div className="grid gap-3">
        {flags.map((f) => (
          <Card key={f.key} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-sm font-semibold">{f.key}</p>
              <p className="text-sm text-ink-soft">{f.description}</p>
            </div>
            <div className="flex items-center gap-3">
              <Status s={f.enabled ? "active" : "closed"} label={f.enabled ? "On" : "Off"} />
              {can(u.roles, "flags", "write") && (
                <ActionForm action={adminFlag}>
                  <input type="hidden" name="key" value={f.key} />
                  <SubmitButton className="btn btn-ghost !min-h-10 text-sm">{f.enabled ? "Turn off" : "Turn on"}</SubmitButton>
                </ActionForm>
              )}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
