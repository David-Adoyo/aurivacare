import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBusiness } from "@/server/business";
import { documentViewer, logDocument } from "@/server/documents";
import { canUseLetters, getLetterTemplate, letterDataFor, sampleLetterData } from "@/server/letters";
import { LETTER_FIELDS } from "@/content/letters";
import { DocPage, DocSheet, Signature } from "@/components/docs/DocShell";
import { Editable } from "@/components/docs/Editable";
import { fillFields, InlineText, LetterText } from "@/components/docs/LetterText";

export const metadata: Metadata = { title: "Letter", robots: { index: false } };

export default async function LetterDocument({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ record?: string; sample?: string }> }) {
  const [{ key }, sp] = await Promise.all([params, searchParams]);
  const u = await documentViewer(`/documents/letter/${key}${sp.record ? `?record=${encodeURIComponent(sp.record)}` : ""}`);
  const t = await getLetterTemplate(key);
  if (!t || !u.mfa || !canUseLetters(u.roles, t.context)) notFound();
  const b = await getBusiness();
  const sample = sp.sample === "1" || (!sp.record && t.context !== "none");
  const data = sample ? sampleLetterData(t.context, b) : await letterDataFor(t.context, sp.record, u, b);
  if (!data) notFound();
  if (!sample) await logDocument(u, "letter", sp.record ?? key, { template: key });
  const labels = Object.fromEntries(LETTER_FIELDS[t.context]);
  const subject = fillFields(t.subject, data.fields, labels);
  const body = fillFields(t.body, data.fields, labels);
  const gaps = (subject + body).match(/\[[^\]\n]{1,80}\]/g)?.length ?? 0;
  const back = sample ? { href: `/admin/letters/${key}`, label: "Back to template" } : data.back;
  return (
    <DocPage
      b={b}
      back={back}
      title={`${t.name}${data.reference && !sample ? ` ${data.reference}` : ""} AUVIRA CARE`}
      note={
        <p className="rounded-[14px] bg-paper px-4 py-3 text-sm ring-1 ring-line">
          {sample ? <><span className="font-semibold">Preview with example details.</span> Open letters from a booking, quote, applicant, partner or complaint to fill in real details. </> : null}
          Click anywhere on the letter to edit this copy before printing; changes are not saved.
          {gaps > 0 && <> <span className="font-semibold">{gaps} highlighted gap{gaps === 1 ? "" : "s"}</span> to complete.</>}
        </p>
      }
    >
      <DocSheet b={b} reference={sample ? "SAMPLE" : data.reference}>
        <div className="flex items-start justify-between gap-8">
          <Editable label="Recipient" className="min-w-[60mm]">
            {data.recipient ? (
              <>
                <p className="font-bold">{data.recipient.name}</p>
                {data.recipient.lines.map((l) => <p key={l}>{l}</p>)}
              </>
            ) : (
              <>
                <p className="font-bold"><mark className="bg-lime-soft print:bg-transparent">[Recipient name]</mark></p>
                <p><mark className="bg-lime-soft print:bg-transparent">[Address]</mark></p>
              </>
            )}
          </Editable>
          <Editable label="Date" className="shrink-0 text-right">
            <p>{data.fields.today}</p>
          </Editable>
        </div>
        <Editable label="Subject" className="mt-[8mm]">
          <p className="text-[11.5pt] font-bold">
            <InlineText text={subject} />
          </p>
        </Editable>
        <Editable label="Letter body" className="mt-[2mm] text-[10.5pt]">
          <LetterText text={body} />
          <p className="mt-[6mm]">Yours sincerely,</p>
        </Editable>
        <Signature
          b={b}
          label="For"
          right={
            t.acceptance ? (
              <div>
                <p className="text-ink-soft">Accepted by {data.recipient?.name ?? "the recipient"}</p>
                <div className="mt-[11mm] border-b border-ink/60" />
                <p className="mt-1.5 grid grid-cols-2 gap-4 text-ink-soft"><span>Signature</span><span>Date</span></p>
              </div>
            ) : undefined
          }
        />
      </DocSheet>
    </DocPage>
  );
}
