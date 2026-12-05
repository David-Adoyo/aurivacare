import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/server/auth/session";
import { BADGE_LABELS, DOC_TYPES, eligibleOpportunities, partnerDashboard, partnerForUser } from "@/server/services/partners";
import { Card, CardTitle, Empty, PageHead, Pill, Status, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select } from "@/components/app/fields";
import { uploadDocAction } from "@/server/actions/partner";
import { formatDate, formatKES, todayNairobi } from "@/lib/format";
import { signedUrl } from "@/server/storage";

export const metadata: Metadata = { title: "Partner portal", robots: { index: false } };

export default async function PartnerHome({ searchParams }: { searchParams: Promise<{ registered?: string }> }) {
  const u = await requireRole("partner", "/partners/app");
  const sp = await searchParams;
  const p = await partnerForUser(u.id);
  if (!p) redirect("/partners/register");
  const [d, opps] = await Promise.all([partnerDashboard(p.id), eligibleOpportunities(p.id)]);
  const today = todayNairobi();
  const checklist = Object.entries(DOC_TYPES).map(([k, t]) => {
    const latest = d.docs.find((x) => x.docType === k);
    return { k, t, latest };
  });
  const required = checklist.filter((c) => c.t.required);
  const done = required.filter((c) => c.latest?.status === "approved").length;
  return (
    <>
      {sp.registered && (
        <div role="status" className="mb-6 rounded-[20px] bg-lime p-5 sm:p-6">
          <p className="display text-[1.6rem]">Application received.</p>
          <p className="mt-1 text-sm">Upload your documents below so our partner team can verify {p.name}.</p>
        </div>
      )}
      <PageHead eyebrow="Partner portal" title={p.name} actions={<Status s={p.status} />}>
        {p.status === "verified"
          ? "You are verified. Eligible opportunities in your categories and areas appear below."
          : `Verification: ${done} of ${required.length} required documents approved. Opportunities unlock once you are verified.`}
      </PageHead>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid gap-6">
          <Card>
            <CardTitle>Open opportunities</CardTitle>
            {p.status !== "verified" ? (
              <Empty title="Available after verification">AUVIRA CARE shares anonymised, area-level details. Client names and exact addresses are shared only with the partner awarded the job.</Empty>
            ) : opps.length ? (
              <ul className="grid gap-3">
                {opps.map((o) => (
                  <li key={o.id}>
                    <Link href={`/partners/app/opportunities/${o.id}`} className="group block rounded-[20px] p-4 ring-1 ring-line transition hover:bg-mist">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold">{o.serviceName} · {o.area}</p>
                        <span className="text-xs text-ink-soft">{o.ref} · quotes close {formatDate(o.deadline)}</span>
                      </div>
                      <p className="mt-1 text-sm text-ink-soft">{o.clientType}{o.size ? ` · ${o.size}` : ""}</p>
                      <p className="mt-2 line-clamp-2 text-sm">{o.summary}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="No open opportunities right now">We notify you when a job matches your categories, areas and badges.</Empty>
            )}
          </Card>
          <Card>
            <CardTitle>Your quotations</CardTitle>
            <Table
              empty="No quotations yet."
              head={["Opportunity", "Area", "Price", "Updated", "Status"]}
              rows={d.quotes.map((q) => [
                <Link key="o" className="font-semibold hover:underline" href={`/partners/app/opportunities/${q.opportunityId}`}>{q.opportunity.ref}</Link>,
                q.opportunity.area,
                formatKES(q.priceCents),
                formatDate(q.updatedAt),
                <Status key="s" s={q.status} />,
              ])}
            />
          </Card>
          <Card>
            <CardTitle>Work orders</CardTitle>
            <Table
              empty="Awarded jobs appear here."
              head={["Reference", "Scheduled", "Status"]}
              rows={d.orders.map((w) => [
                <Link key="w" className="font-semibold hover:underline" href={`/partners/app/work-orders/${w.id}`}>{w.ref}</Link>,
                w.scheduledDate ? formatDate(w.scheduledDate) : "To be agreed",
                <Status key="s" s={w.status} />,
              ])}
            />
          </Card>
          <Card>
            <CardTitle><span id="payouts">Payouts</span></CardTitle>
            <Table
              empty="Payouts are created when operations signs off a job."
              head={["Work order", "Gross", "Commission", "Net", "Status"]}
              rows={d.payouts.map((x) => [
                d.orders.find((w) => w.id === x.workOrderId)?.ref ?? "—",
                formatKES(x.grossCents),
                formatKES(x.commissionCents),
                formatKES(x.netCents),
                <Status key="s" s={x.status} />,
              ])}
            />
          </Card>
        </div>

        <div className="grid h-fit gap-6">
          <Card>
            <CardTitle>Badges</CardTitle>
            <div className="flex flex-wrap gap-2">
              {d.badges.length ? (
                d.badges.map((b) => {
                  const expired = b.expiresAt && b.expiresAt < today;
                  return (
                    <Pill key={b.id} tone={expired ? "danger" : "success"}>
                      {BADGE_LABELS[b.badge] ?? b.badge}
                      {b.expiresAt ? ` · ${expired ? "expired" : "to"} ${formatDate(b.expiresAt)}` : ""}
                    </Pill>
                  );
                })
              ) : (
                <p className="text-sm text-ink-soft">Badges are granted as documents are approved.</p>
              )}
            </div>
          </Card>
          <Card>
            <CardTitle><span id="documents">Verification documents</span></CardTitle>
            <ul className="mb-5 grid gap-2.5 text-sm">
              {checklist.map(({ k, t, latest }) => (
                <li key={k} className="flex items-start justify-between gap-3">
                  <span>
                    {t.label}
                    {!t.required && <span className="text-ink-soft"> (optional)</span>}
                    {latest?.attachmentId && (
                      <a className="ml-1 text-xs underline" href={signedUrl(latest.attachmentId)}>view</a>
                    )}
                    {latest?.note && <span className="block text-xs text-ink-soft">{latest.note}</span>}
                  </span>
                  {latest ? <Status s={latest.status} /> : <Pill>Not uploaded</Pill>}
                </li>
              ))}
            </ul>
            <ActionForm action={uploadDocAction} resetOnSuccess className="grid gap-4 border-t border-line pt-5">
              <Select name="docType" label="Document" required options={Object.entries(DOC_TYPES).map(([value, t]) => ({ value, label: t.label }))} />
              <Input name="expiresAt" type="date" label="Expiry date" hint="Required for certificates, permits, insurance and licences." />
              <Input name="file" type="file" label="File" required accept="application/pdf,image/jpeg,image/png,image/webp" hint="PDF, JPG, PNG or WebP, up to 8 MB." />
              <SubmitButton pendingLabel="Uploading…">Upload</SubmitButton>
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
