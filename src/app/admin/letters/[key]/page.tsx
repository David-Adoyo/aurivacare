import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Pill } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Textarea } from "@/components/app/fields";
import { adminLetterTemplate } from "@/server/actions/admin";
import { canUseLetters, getLetterTemplate } from "@/server/letters";
import { CONTEXT_LABELS, findLetterTemplate, LETTER_FIELDS } from "@/content/letters";

export const metadata: Metadata = { title: "Edit letter template · Admin", robots: { index: false } };

export default async function EditLetter({ params }: { params: Promise<{ key: string }> }) {
  const u = await guard("letters");
  if (!u) return <Forbidden />;
  const { key } = await params;
  const t = await getLetterTemplate(key);
  if (!t) notFound();
  if (!canUseLetters(u.roles, t.context)) return <Forbidden />;
  const write = canUseLetters(u.roles, t.context, "write");
  const original = findLetterTemplate(key)!;
  return (
    <>
      <PageHead eyebrow={`Letter templates · ${CONTEXT_LABELS[t.context]}`} title={t.name} actions={t.edited ? <Pill tone="success">Edited</Pill> : <Pill>Original wording</Pill>}>
        {t.description}
      </PageHead>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <ActionForm action={adminLetterTemplate} className="grid gap-4">
            <input type="hidden" name="key" value={t.key} />
            <fieldset disabled={!write} className="grid gap-4">
              <Input name="subject" label="Subject line" defaultValue={t.subject} required />
              <Textarea name="body" label="Letter" defaultValue={t.body} rows={22} required className="[&_textarea]:font-mono [&_textarea]:text-[0.85rem] [&_textarea]:leading-relaxed" />
            </fieldset>
            <div className="flex flex-wrap gap-2">
              {write && <SubmitButton className="btn btn-lime">Save wording</SubmitButton>}
              <Link href={`/documents/letter/${t.key}?sample=1`} target="_blank" className="btn btn-ghost">Preview on letterhead</Link>
            </div>
          </ActionForm>
          {write && (
            <ActionForm action={adminLetterTemplate} className="mt-4 border-t border-line pt-4">
              <input type="hidden" name="key" value={t.key} />
              <input type="hidden" name="reset" value="1" />
              {t.edited ? (
                <SubmitButton className="text-sm font-semibold text-danger underline underline-offset-4" pendingLabel="Resetting…">Reset to the original wording</SubmitButton>
              ) : (
                <p className="text-sm text-ink-soft">Using the original wording.</p>
              )}
            </ActionForm>
          )}
        </Card>
        <div className="grid h-fit gap-6">
          <Card>
            <CardTitle>Fields you can use</CardTitle>
            <p className="-mt-2 mb-3 text-xs text-ink-soft">Type these exactly. They fill in from the record or your Settings.</p>
            <ul className="grid gap-1.5 text-sm">
              {LETTER_FIELDS[t.context].map(([k, label]) => (
                <li key={k} className="flex items-baseline justify-between gap-3">
                  <code className="rounded bg-mist px-1.5 py-0.5 font-mono text-[0.78rem]">{`{{${k}}}`}</code>
                  <span className="text-right text-xs text-ink-soft">{label}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardTitle>Formatting</CardTitle>
            <ul className="grid gap-2 text-sm text-ink-soft">
              <li>Leave a blank line between paragraphs.</li>
              <li>Start a line with <code className="font-mono">- </code> for a bullet point.</li>
              <li>Wrap words in <code className="font-mono">**double stars**</code> for bold.</li>
              <li>Put text in <code className="font-mono">[square brackets]</code> for gaps to fill in before printing; they are highlighted.</li>
              <li>The greeting is in the letter; “Yours sincerely” and the signature block are added for you.</li>
            </ul>
          </Card>
          {original.acceptance && (
            <p className="rounded-[14px] bg-lime-soft px-4 py-3 text-sm">This letter includes a signature block for the recipient to accept.</p>
          )}
        </div>
      </div>
    </>
  );
}
