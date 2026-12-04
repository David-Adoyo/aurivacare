import { Fragment } from "react";

/**
 * Renders letter text: {{field}} values filled in, empty fields and
 * [gaps] highlighted for completion, "- " bullets, **bold**, and blank
 * lines between paragraphs. Values are rendered as text, never as HTML.
 */
export function fillFields(text: string, fields: Record<string, string>, labels: Record<string, string>) {
  // A paragraph that is only an empty field (e.g. an unset policy) is dropped.
  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/).filter((blk) => {
    const m = blk.trim().match(/^\{\{\s*([\w.]+)\s*\}\}$/);
    return !(m && !fields[m[1]]?.trim());
  });
  return blocks
    .join("\n\n")
    .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k: string) => (fields[k]?.trim() ? fields[k] : `[${labels[k] ?? k}]`));
}

function inline(text: string) {
  // **bold** and [gap] markers
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]\n]{1,80}\])/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith("[") && p.endsWith("]")) return <mark key={i} className="rounded-[3px] bg-lime-soft px-0.5 text-ink print:bg-transparent">{p}</mark>;
    return <Fragment key={i}>{p}</Fragment>;
  });
}

export function LetterText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      {blocks.map((blk, i) => {
        const lines = blk.split("\n");
        if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
          return (
            <ul key={i} className="my-[3mm] list-disc space-y-[1mm] pl-[6mm]">
              {lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-•]\s+/, ""))}</li>)}
            </ul>
          );
        }
        return (
          <p key={i} className="my-[3mm]">
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </>
  );
}

/** One line of letter text (subject lines): bold and gaps, no paragraphs. */
export function InlineText({ text }: { text: string }) {
  return <>{inline(text.replace(/\s*\n+\s*/g, " "))}</>;
}
