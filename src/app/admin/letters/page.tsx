import type { Metadata } from "next";
import Link from "next/link";
import { guard } from "@/server/auth/guard";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Pill } from "@/components/app/ui";
import { canUseLetters, listLetterTemplates } from "@/server/letters";
import { CONTEXT_LABELS, type LetterContext } from "@/content/letters";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Letter templates · Admin", robots: { index: false } };

const ORDER: LetterContext[] = ["booking", "quote", "complaint", "application", "partner", "none"];
const WHERE: Record<LetterContext, string> = {
  booking: "Open a booking to produce these.",
  quote: "Open a quote request to produce these.",
  complaint: "Produce these from the Complaints list.",
  application: "Open an application in Recruitment to produce these.",
  partner: "Open a partner company to produce these.",
  none: "Create these directly.",
};

export default async function LettersAdmin() {
  const u = await guard("letters");
  if (!u) return <Forbidden />;
  const all = (await listLetterTemplates()).filter((t) => canUseLetters(u.roles, t.context));
  return (
    <>
      <PageHead eyebrow="System" title="Letter templates">
        Branded letters on AUVIRA CARE letterhead. Each one fills in from the record you open it from, can be edited before printing, and saves as a PDF. Change the standard wording here.
      </PageHead>
      <div className="grid gap-6">
        {ORDER.filter((c) => all.some((t) => t.context === c)).map((c) => (
          <Card key={c}>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[1.05rem] font-bold">{CONTEXT_LABELS[c]}</h2>
              <p className="text-xs text-ink-soft">{WHERE[c]}</p>
            </div>
            <ul className="grid gap-2 md:grid-cols-2">
              {all.filter((t) => t.context === c).map((t) => (
                <li key={t.key} className="flex flex-col justify-between gap-3 rounded-[14px] bg-mist p-4">
                  <div>
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {t.name}
                      {t.edited && <Pill tone="success">Edited {t.updatedAt ? formatDate(t.updatedAt) : ""}</Pill>}
                    </p>
                    <p className="mt-1 text-sm text-ink-soft">{t.description}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-sm">
                    {c === "none" && (
                      <Link href={`/documents/letter/${t.key}`} target="_blank" className="btn btn-lime !min-h-10 !px-4 text-sm">Create letter</Link>
                    )}
                    <Link href={`/admin/letters/${t.key}`} className="btn btn-ghost !min-h-10 !px-4 text-sm">Edit wording</Link>
                    <Link href={`/documents/letter/${t.key}?sample=1`} target="_blank" className="btn btn-ghost !min-h-10 !px-4 text-sm">Preview</Link>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}
