import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { requireRole } from "@/server/auth/session";
import { Card, CardTitle, DL, PageHead, Status, Timeline } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { answerQuote } from "@/server/actions/customer";
import { formatDate, formatKES } from "@/lib/format";
import Link from "next/link";

export const metadata: Metadata = { title: "Quote", robots: { index: false } };

export default async function QuoteDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const u = await requireRole("customer", "/account");
  const { id } = await params;
  const sp = await searchParams;
  const db = await getDb();
  const [q] = await db.select().from(schema.quoteRequests).where(and(eq(schema.quoteRequests.id, id), eq(schema.quoteRequests.customerId, u.id)));
  if (!q) notFound();
  const [quotes, history] = await Promise.all([
    db.select().from(schema.quotes).where(eq(schema.quotes.quoteRequestId, q.id)).orderBy(desc(schema.quotes.createdAt)),
    db.select().from(schema.statusHistory).where(and(eq(schema.statusHistory.entity, "quote_request"), eq(schema.statusHistory.entityId, q.id))).orderBy(asc(schema.statusHistory.createdAt)),
  ]);
  const open = quotes.find((x) => x.status === "sent");
  return (
    <>
      {sp.new && (
        <div role="status" className="mb-6 rounded-[20px] bg-lime p-5 sm:p-6">
          <p className="display text-[1.6rem]">Quote request received: {q.ref}</p>
          <p className="mt-1 text-sm">A project lead will review the scope and contact you, and may suggest a site visit.</p>
        </div>
      )}
      <PageHead eyebrow={`Quote request ${q.ref}`} title={q.projectType} actions={<Status s={q.status === "published" ? "under_review" : q.status} />} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-6">
          {open && (
            <Card className="!bg-navy text-paper on-dark ring-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="label text-lime">Your quotation{open.number ? ` · ${open.number}` : ""}</p>
                <Link href={`/documents/quotation/${open.id}`} target="_blank" className="text-sm font-semibold text-paper underline underline-offset-4 hover:text-lime">View and download PDF</Link>
              </div>
              <p className="display mt-2 text-[2.6rem]">{formatKES(open.amountCents)}</p>
              <p className="mt-1 text-sm text-paper/80">Valid until {formatDate(open.validUntil)}{open.depositCents ? ` · Deposit ${formatKES(open.depositCents)}` : ""}</p>
              <div className="mt-4 grid gap-2 text-sm">
                <p><span className="font-semibold">Scope:</span> {open.scope}</p>
                {open.exclusions && <p><span className="font-semibold">Not included:</span> {open.exclusions}</p>}
              </div>
              <ActionForm action={answerQuote} className="mt-6 flex flex-wrap gap-2">
                <input type="hidden" name="quoteId" value={open.id} />
                <SubmitButton className="btn btn-lime" name="decision" value="accept">Accept quote</SubmitButton>
                <SubmitButton className="btn btn-white" name="decision" value="decline" pendingLabel="Sending…">Decline</SubmitButton>
              </ActionForm>
            </Card>
          )}
          <Card>
            <CardTitle>Your request</CardTitle>
            <DL
              items={[
                ["Organisation", q.organisation],
                ["Site", `${q.siteAddress}, ${q.area}`],
                ["Scope", q.scope],
                ["Size", q.siteSize],
                ["Start / finish", `${q.startDate ? formatDate(q.startDate) : "Flexible"} → ${q.deadline ? formatDate(q.deadline) : "Open"}`],
                ["Access", q.accessHours],
                ["Requirements", q.requirements.join(", ") || "None"],
                ["Budget", q.budgetCents ? formatKES(q.budgetCents) : "Not given"],
                ["KRA PIN", q.buyerKraPin],
              ]}
            />
          </Card>
          {quotes.filter((x) => x.status !== "sent").length > 0 && (
            <Card>
              <CardTitle>Earlier quotes</CardTitle>
              <ul className="grid gap-2 text-sm">
                {quotes.filter((x) => x.status !== "sent").map((x) => (
                  <li key={x.id} className="flex justify-between gap-3">
                    <span>
                      {x.number ? <Link className="font-semibold underline underline-offset-4" href={`/documents/quotation/${x.id}`} target="_blank">{x.number}</Link> : "Quote"} · {formatKES(x.amountCents)} · {formatDate(x.createdAt)}
                    </span>
                    <Status s={x.status} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <Card className="h-fit">
          <CardTitle>Progress</CardTitle>
          <Timeline items={history.map((h) => ({ at: h.createdAt, to: h.toStatus === "published" ? "under_review" : h.toStatus, from: h.fromStatus, note: h.toStatus === "published" ? "Our team is sourcing the right specialists." : h.note }))} />
        </Card>
      </div>
    </>
  );
}
