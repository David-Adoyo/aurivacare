import type { Metadata } from "next";
import Link from "next/link";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { sentEmails } from "@/server/services/staff-email";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Status, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Select, Textarea } from "@/components/app/fields";
import { adminSendEmail } from "@/server/actions/admin";
import { EMAIL_LIMITS, EMAIL_TEMPLATES, mailboxesFor } from "@/lib/staff-email";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Send email · Admin", robots: { index: false } };

export default async function AdminEmail({ searchParams }: { searchParams: Promise<{ template?: string; to?: string }> }) {
  const u = await guard("email");
  if (!u) return <Forbidden />;
  const sp = await searchParams;
  const t = sp.template ? EMAIL_TEMPLATES[sp.template] : undefined;
  const boxes = mailboxesFor(u.roles);
  const write = can(u.roles, "email", "write") && boxes.length > 0;
  const sent = await sentEmails(u);
  return (
    <>
      <PageHead eyebrow="Customers" title="Send email">
        <p className="mt-2 max-w-2xl text-sm text-ink-soft">Official email from an @auvira.co.ke address, in the AUVIRA layout with your name signed at the end. Replies go to the address you send from. Every email is logged.</p>
      </PageHead>
      <div className="grid max-w-5xl gap-6">
        <Card>
          <CardTitle>New email</CardTitle>
          <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-soft">Start from:</span>
            {Object.entries(EMAIL_TEMPLATES).map(([k, v]) => (
              <Link key={k} href={`/admin/email?template=${k}`} className={`rounded-full px-3 py-1 font-semibold ring-1 ${sp.template === k ? "bg-navy text-paper ring-navy" : "ring-line hover:ring-ink/30"}`}>{v.label}</Link>
            ))}
            {t && <Link href="/admin/email" className="text-ink-soft underline underline-offset-4">Clear</Link>}
          </div>
          {write ? (
            <ActionForm key={sp.template ?? "blank"} action={adminSendEmail} encType="multipart/form-data" resetOnSuccess className="grid gap-4">
              <Select name="from" label="From" required placeholder="Choose an address" defaultValue={boxes[0].address} options={boxes.map((b) => ({ value: b.address, label: `${b.label} <${b.address}>` }))} />
              <Input name="to" label="To" required defaultValue={sp.to ?? ""} placeholder="customer@example.com" hint={`Separate several addresses with commas. Up to ${EMAIL_LIMITS.recipients} people.`} />
              <Input name="cc" label="Cc" placeholder="colleague@auvira.co.ke" />
              <Input name="subject" label="Subject" required defaultValue={t?.subject ?? ""} maxLength={200} />
              <Textarea name="body" label="Message" required rows={12} defaultValue={t?.body ?? ""} hint="Leave a blank line between paragraphs. Your name and the sending address are added at the end." />
              <div>
                <label htmlFor="files" className="mb-1.5 block text-sm font-semibold">Attachments <span className="font-normal text-ink-soft">(optional)</span></label>
                <input id="files" name="files" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx,.csv,.txt" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-navy file:px-4 file:py-2 file:font-semibold file:text-paper" />
                <p className="mt-1.5 text-xs text-ink-soft">Up to {EMAIL_LIMITS.files} files, 8 MB in total: PDF, images, Word, Excel, CSV or text.</p>
              </div>
              <div><SubmitButton pendingLabel="Sending…">Send email</SubmitButton></div>
            </ActionForm>
          ) : (
            <p className="text-sm text-ink-soft">Your role can view sent emails but not send them.</p>
          )}
        </Card>
        <Card>
          <CardTitle>{u.roles.includes("super_admin") ? "Sent by staff" : "Sent by you"}</CardTitle>
          <Table
            empty="No emails sent yet."
            head={["When", "From", "To", "Subject", "Status"]}
            rows={sent.map((e) => [
              formatDate(e.createdAt, true),
              <span key="f" className="text-xs">{e.senderName}<br /><span className="text-ink-soft">{e.fromAddress}</span></span>,
              <span key="t" className="text-xs">{e.toAddresses}{e.ccAddresses ? <><br /><span className="text-ink-soft">cc {e.ccAddresses}</span></> : null}</span>,
              <span key="s" className="text-xs">{e.subject}{e.attachmentNames ? <><br /><span className="text-ink-soft">Attached: {e.attachmentNames}</span></> : null}</span>,
              <Status key="st" s={e.status} label={e.status} />,
            ])}
          />
        </Card>
      </div>
    </>
  );
}
