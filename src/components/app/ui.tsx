import Link from "next/link";
import { STATUS_TONE } from "@/lib/states";
import { humanise } from "@/lib/format";
import { ArrowRight } from "@/components/ui/icons";

const TONES = {
  neutral: "bg-mist text-ink-soft ring-line",
  info: "bg-sky/35 text-navy ring-sky",
  success: "bg-success-soft text-success ring-success/25",
  warning: "bg-lime-soft text-ink ring-lime-deep",
  danger: "bg-danger-soft text-danger ring-danger/25",
};

export function Status({ s, label }: { s: string; label?: string }) {
  const tone = STATUS_TONE[s] ?? "neutral";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${TONES[tone]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label ?? humanise(s)}
    </span>
  );
}

export function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: keyof typeof TONES }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${TONES[tone]}`}>{children}</span>;
}

export function Card({ children, className = "", as: As = "section" }: { children: React.ReactNode; className?: string; as?: "section" | "div" | "article" }) {
  return <As className={`rounded-[20px] bg-paper p-5 ring-1 ring-line sm:p-6 ${className}`}>{children}</As>;
}

export function CardTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-[1.05rem] font-bold">{children}</h2>
      {action}
    </div>
  );
}

export function PageHead({ eyebrow, title, children, actions }: { eyebrow?: React.ReactNode; title: React.ReactNode; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="label text-ink-soft">{eyebrow}</p>}
        <h1 className="display mt-2 text-[clamp(1.9rem,1.2rem+2vw,2.75rem)] leading-[1.05]">{title}</h1>
        {children && <div className="mt-3 max-w-[62ch] text-ink-soft">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Empty({ title, children, cta }: { title: string; children?: React.ReactNode; cta?: { href: string; label: string } }) {
  return (
    <div className="rounded-[20px] border border-dashed border-line bg-mist/50 px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {children && <p className="mx-auto mt-2 max-w-[48ch] text-sm text-ink-soft">{children}</p>}
      {cta && (
        <Link href={cta.href} className="btn btn-ink mt-5 !min-h-11 text-sm">
          {cta.label} <ArrowRight width={16} height={16} />
        </Link>
      )}
    </div>
  );
}

export function DL({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[minmax(120px,auto)_1fr]">
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-ink-soft">{k}</dt>
          <dd className="font-medium [overflow-wrap:anywhere]">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Table({ head, rows, empty = "Nothing here yet." }: { head: string[]; rows: React.ReactNode[][]; empty?: string }) {
  if (!rows.length) return <p className="rounded-[14px] bg-mist px-4 py-6 text-center text-sm text-ink-soft">{empty}</p>;
  return (
    <div className="-mx-5 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-sm">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="border-b border-line px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-ink-soft first:pl-5 sm:first:pl-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="hover:bg-mist/60">
              {r.map((c, j) => (
                <td key={j} className="border-b border-line/70 px-3 py-3 align-top first:pl-5 sm:first:pl-3">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Timeline({ items }: { items: { at: Date; to: string; from: string | null; note: string | null }[] }) {
  if (!items.length) return null;
  return (
    <ol className="relative grid gap-4 border-l border-line pl-5">
      {items.map((h, i) => (
        <li key={i} className="relative">
          <span aria-hidden className="absolute -left-[25px] top-1.5 size-2.5 rounded-full bg-navy ring-4 ring-paper" />
          <div className="flex flex-wrap items-center gap-2">
            <Status s={h.to} />
            <time className="text-xs text-ink-soft" dateTime={h.at.toISOString()}>
              {h.at.toLocaleString("en-GB", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" })}
            </time>
          </div>
          {h.note && <p className="mt-1 text-sm text-ink-soft">{h.note}</p>}
        </li>
      ))}
    </ol>
  );
}

export function SandboxNote({ children }: { children: React.ReactNode }) {
  if (process.env.APP_ENV === "production") return null;
  return (
    <div role="note" className="rounded-[14px] border border-dashed border-navy/40 bg-sky/20 px-4 py-3 text-sm">
      <span className="font-semibold">Sandbox · </span>
      {children}
    </div>
  );
}
