import type { Metadata } from "next";
import { LetterLinks } from "@/components/app/LetterLinks";
import { notFound } from "next/navigation";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, DL, PageHead, Pill, Status } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input } from "@/components/app/fields";
import { adminPartnerStatus, adminReviewDoc, adminRevokeBadge } from "@/server/actions/admin";
import { BADGE_LABELS, DOC_TYPES } from "@/server/services/partners";
import { signedUrl } from "@/server/storage";
import { findFamily } from "@/config/services";
import { formatDate, todayNairobi } from "@/lib/format";

export const metadata: Metadata = { title: "Partner · Admin", robots: { index: false } };

export default async function AdminPartner({ params }: { params: Promise<{ id: string }> }) {
  const u = await guard("partners");
  if (!u) return <Forbidden />;
  const { id } = await params;
  const db = await getDb();
  const [p] = await db.select().from(schema.partnerCompanies).where(eq(schema.partnerCompanies.id, id));
  if (!p) notFound();
  const [docs, badges] = await Promise.all([
    db.select().from(schema.partnerDocuments).where(eq(schema.partnerDocuments.partnerId, p.id)).orderBy(desc(schema.partnerDocuments.createdAt)),
    db.select().from(schema.partnerBadges).where(and(eq(schema.partnerBadges.partnerId, p.id), isNull(schema.partnerBadges.revokedAt))),
  ]);
  const approve = can(u.roles, "partners", "approve");
  const today = todayNairobi();
  return (
    <>
      <PageHead eyebrow="Partner" title={p.name} actions={<Status s={p.status} />} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid gap-6">
          <Card>
            <CardTitle>Company</CardTitle>
            <DL items={[["Registration", p.registrationNo], ["KRA PIN", p.kraPin], ["eTIMS", p.etimsCapable ? "Yes" : "No"], ["Contact", `${p.contactName ?? ""} · ${p.contactPhone ?? ""} · ${p.contactEmail ?? ""}`], ["Office", p.officeArea], ["Categories", p.families.map((f) => findFamily(f)?.name ?? f).join(", ")], ["Areas", p.areas.join(", ")], ["Capacity", p.staffCapacity], ["Equipment", p.equipment], ["References", p.references], ["Terms accepted", p.termsAcceptedAt ? formatDate(p.termsAcceptedAt) : "No"]]} />
          </Card>
          <Card>
            <CardTitle>Documents</CardTitle>
            {docs.length === 0 && <p className="text-sm text-ink-soft">No documents uploaded yet.</p>}
            <ul className="grid gap-3">
              {docs.map((d) => (
                <li key={d.id} className="rounded-[14px] bg-mist p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{DOC_TYPES[d.docType]?.label ?? d.docType}</p>
                    <Status s={d.status} />
                  </div>
                  <p className="mt-1 text-xs text-ink-soft">
                    Uploaded {formatDate(d.createdAt)}{d.expiresAt ? ` · expires ${formatDate(d.expiresAt)}` : ""}
                    {d.expiresAt && d.expiresAt < today && <span className="font-semibold text-danger"> (expired)</span>}
                    {d.attachmentId && <> · <a className="underline" href={signedUrl(d.attachmentId)}>Open file</a></>}
                  </p>
                  {d.note && <p className="mt-1 text-sm">{d.note}</p>}
                  {approve && d.status !== "approved" && (
                    <ActionForm action={adminReviewDoc} className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
                      <input type="hidden" name="docId" value={d.id} />
                      <input type="hidden" name="partnerId" value={p.id} />
                      <Input name="note" label="Note to partner" />
                      <div className="flex gap-1">
                        <SubmitButton className="btn btn-lime !min-h-10 !px-4 text-xs" name="decision" value="approved">Approve</SubmitButton>
                        <SubmitButton className="btn btn-ghost !min-h-10 !px-4 text-xs" name="decision" value="more_info">More info</SubmitButton>
                        <SubmitButton className="btn btn-ghost !min-h-10 !px-4 text-xs !text-danger" name="decision" value="rejected">Reject</SubmitButton>
                      </div>
                    </ActionForm>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="grid h-fit gap-6">
          <LetterLinks context="partner" recordId={p.id} roles={u.roles} />
          <Card>
            <CardTitle>Badges</CardTitle>
            <ul className="grid gap-2">
              {badges.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2">
                  <Pill tone={b.expiresAt && b.expiresAt < today ? "danger" : "success"}>{BADGE_LABELS[b.badge] ?? b.badge}{b.expiresAt ? ` · ${formatDate(b.expiresAt)}` : ""}</Pill>
                  {approve && (
                    <ActionForm action={adminRevokeBadge}>
                      <input type="hidden" name="badgeId" value={b.id} />
                      <input type="hidden" name="partnerId" value={p.id} />
                      <SubmitButton className="text-xs font-semibold text-danger underline">Revoke</SubmitButton>
                    </ActionForm>
                  )}
                </li>
              ))}
              {!badges.length && <li className="text-sm text-ink-soft">None yet.</li>}
            </ul>
          </Card>
          {approve && (
            <Card>
              <CardTitle>Decision</CardTitle>
              <ActionForm action={adminPartnerStatus} className="grid gap-3">
                <input type="hidden" name="id" value={p.id} />
                <Input name="note" label="Note" />
                <div className="flex flex-wrap gap-2">
                  {p.status !== "verified" && <SubmitButton className="btn btn-lime !min-h-10 text-sm" name="to" value="verified">Verify</SubmitButton>}
                  {p.status === "submitted" && <SubmitButton className="btn btn-ghost !min-h-10 text-sm" name="to" value="under_review">Start review</SubmitButton>}
                  {p.status !== "suspended" && p.status === "verified" && <SubmitButton className="btn btn-ghost !min-h-10 text-sm !text-danger" name="to" value="suspended">Suspend</SubmitButton>}
                  {p.status !== "rejected" && p.status !== "verified" && <SubmitButton className="btn btn-ghost !min-h-10 text-sm !text-danger" name="to" value="rejected">Reject</SubmitButton>}
                </div>
              </ActionForm>
              <p className="mt-3 text-xs text-ink-soft">Verification requires approved registration, KRA PIN, tax compliance and business permit documents.</p>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
