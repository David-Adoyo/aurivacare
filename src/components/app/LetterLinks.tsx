import Link from "next/link";
import { Card, CardTitle } from "./ui";
import { LETTER_TEMPLATES, type LetterContext } from "@/content/letters";
import { canUseLetters } from "@/server/letters";

/** Letters that can be produced for this record, opening as printable documents. */
export function LetterLinks({ context, recordId, roles }: { context: Exclude<LetterContext, "none">; recordId: string; roles: readonly string[] }) {
  if (!canUseLetters(roles, context)) return null;
  const list = LETTER_TEMPLATES.filter((t) => t.context === context);
  return (
    <Card>
      <CardTitle>Letters</CardTitle>
      <ul className="grid gap-1.5">
        {list.map((t) => (
          <li key={t.key}>
            <Link href={`/documents/letter/${t.key}?record=${encodeURIComponent(recordId)}`} target="_blank" className="flex items-center justify-between gap-3 rounded-[12px] bg-mist px-3 py-2.5 text-sm font-semibold hover:bg-lime-soft">
              {t.name}
              <span aria-hidden className="text-ink-soft">↗</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-ink-soft">Opens on letterhead, filled in from this record, ready to edit and save as PDF.</p>
    </Card>
  );
}
