import Link from "next/link";
import { PhotoSlot } from "@/components/ui/PhotoSlot";
import { Notch } from "@/components/ui/Notch";
import { ArrowRight, ArrowUpRight, Plus } from "@/components/ui/icons";
import { businessDefaults } from "@/config/business";

export const inner = "mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-[clamp(32px,6vw,112px)]";

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export const siteUrl = () => process.env.PUBLIC_BASE_URL ?? `https://${businessDefaults.DOMAIN}`;

export function Breadcrumbs({ items }: { items: { href: string; label: string }[] }) {
  const all = [{ href: "/", label: "Home" }, ...items];
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-[0.8rem]">
        <ol className="flex flex-wrap items-center gap-1.5 opacity-80">
          {all.map((c, i) => (
            <li key={c.href} className="flex items-center gap-1.5">
              {i < all.length - 1 ? <Link href={c.href} className="hover:underline">{c.label}</Link> : <span aria-current="page">{c.label}</span>}
              {i < all.length - 1 && <span aria-hidden>/</span>}
            </li>
          ))}
        </ol>
      </nav>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: all.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, item: `${siteUrl()}${c.href === "/" ? "" : c.href}` })),
        }}
      />
    </>
  );
}

/** Inner-page hero: the inset rounded panel with the signature notch. */
export function PageHero({
  eyebrow,
  title,
  lead,
  image,
  crumbs,
  actions,
  tone = "navy",
}: {
  eyebrow: string;
  title: React.ReactNode;
  lead?: React.ReactNode;
  image?: string;
  crumbs?: { href: string; label: string }[];
  actions?: React.ReactNode;
  tone?: "navy" | "lime" | "mist";
}) {
  const dark = tone === "navy";
  const bg = { navy: "bg-navy text-paper on-dark", lime: "bg-lime text-ink", mist: "bg-mist text-ink" }[tone];
  // The divider between the text panel and the photo: lime on navy, navy on light tones.
  const line = dark ? "bg-lime" : "bg-navy";
  const text = (
    <div className={`relative px-6 pb-14 pt-28 sm:px-10 lg:px-[clamp(40px,5vw,80px)] lg:pb-20 lg:pt-36 ${image ? "flex flex-col justify-center" : "max-w-[1100px]"}`}>
      {crumbs && <Breadcrumbs items={crumbs} />}
      <p className={`label mt-6 ${dark ? "text-lime" : "text-ink-soft"}`}>{eyebrow}</p>
      <h1 className={`display mt-4 max-w-[16ch] ${image ? "text-[clamp(2.4rem,1.2rem+2.6vw,4.1rem)] leading-[1.04]" : "h1"} ${dark ? "text-lime" : ""}`}>{title}</h1>
      {lead && <div className={`mt-6 max-w-[54ch] text-[1.05rem] leading-relaxed ${dark ? "text-paper/85" : "text-ink-soft"}`}>{lead}</div>}
      {actions && <div className="mt-8 flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
  return (
    <section className="px-[var(--gutter)] pt-[var(--gutter)]">
      <div className={`relative isolate overflow-hidden rounded-[28px] ${bg}`}>
        {image ? (
          <div className="grid lg:min-h-[640px] lg:grid-cols-2">
            {text}
            {/* Photo half: a crisp line marks the edge, no gradient fade. */}
            <div className="relative aspect-[4/3] lg:aspect-auto">
              <span aria-hidden className={`absolute inset-x-0 top-0 z-10 h-[3px] lg:inset-x-auto lg:inset-y-0 lg:left-0 lg:h-auto lg:w-[3px] ${line}`} />
              <PhotoSlot slot={image} sizes="(min-width:1024px) 50vw, 100vw" priority />
            </div>
          </div>
        ) : (
          text
        )}
        <div className="hidden md:block">
          <Notch size={84} radius={24}>
            <span aria-hidden className="size-4 rounded-full bg-lime" />
          </Notch>
        </div>
      </div>
    </section>
  );
}

export function Section({ id, eyebrow, title, intro, children, className = "", tone }: { id?: string; eyebrow?: string; title?: React.ReactNode; intro?: React.ReactNode; children?: React.ReactNode; className?: string; tone?: "sage" | "mist" | "navy" }) {
  const body = (
    <div className={inner}>
      {(title || intro) && (
        <div className="mb-10 grid gap-6 md:grid-cols-2 md:gap-12" data-reveal>
          <div>
            {eyebrow && <p className="label text-ink-soft">{eyebrow}</p>}
            {title && <h2 id={id} className="display h2 mt-3 max-w-[16ch]">{title}</h2>}
          </div>
          {intro && <div className="max-w-[50ch] self-end text-[1.02rem] leading-relaxed text-ink-soft">{intro}</div>}
        </div>
      )}
      {children}
    </div>
  );
  if (tone) {
    const bg = { sage: "bg-sage-soft", mist: "bg-mist", navy: "bg-navy text-paper on-dark" }[tone];
    return (
      <section aria-labelledby={id} className={`px-[var(--gutter)] pt-[var(--gutter)] ${className}`}>
        <div className={`rounded-[28px] py-16 sm:py-20 ${bg}`}>{body}</div>
      </section>
    );
  }
  return <section aria-labelledby={id} className={`py-16 sm:py-24 ${className}`}>{body}</section>;
}

export function Faq({ items, id = "faq" }: { items: [string, React.ReactNode][]; id?: string }) {
  return (
    <>
      <div className="divide-y divide-line border-y border-line">
        {items.map(([q, a]) => (
          <details key={q} className="group">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-[1.05rem] font-semibold">
              {q}
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mist transition group-open:rotate-45 group-open:bg-lime">
                <Plus width={16} height={16} />
              </span>
            </summary>
            <div className="max-w-[68ch] pb-6 leading-relaxed text-ink-soft">{a}</div>
          </details>
        ))}
      </div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          "@id": `#${id}`,
          mainEntity: items.filter(([, a]) => typeof a === "string").map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
        }}
      />
    </>
  );
}

export function CtaBand({ title, text, primary, secondary }: { title: React.ReactNode; text?: React.ReactNode; primary: { href: string; label: string }; secondary?: { href: string; label: string } }) {
  return (
    <section className="px-[var(--gutter)] pt-[var(--gutter)]">
      <div className="relative overflow-hidden rounded-[28px] bg-lime px-6 py-14 sm:px-10 lg:px-[clamp(40px,5vw,80px)] lg:py-20">
        <div className="grid items-end gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="display h2 max-w-[18ch]">{title}</h2>
            {text && <p className="mt-4 max-w-[50ch] text-ink/80">{text}</p>}
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link href={primary.href} className="btn btn-ink">
              {primary.label} <ArrowRight width={18} height={18} />
            </Link>
            {secondary && (
              <Link href={secondary.href} className="btn btn-ghost">
                {secondary.label} <ArrowUpRight width={18} height={18} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function NotchCard({ href, title, text, image, tag, price }: { href: string; title: string; text: string; image?: string; tag?: string; price?: string }) {
  return (
    <Link href={href} className="group relative flex min-h-[320px] flex-col overflow-hidden rounded-[28px] bg-mist" style={{ "--page": "var(--color-paper)" } as React.CSSProperties}>
      {image && (
        <div className="relative aspect-[4/3] overflow-hidden">
          <div className="absolute inset-0 transition-transform duration-700 group-hover:scale-[1.04]">
            <PhotoSlot slot={image} sizes="(min-width:1024px) 30vw, 90vw" showLabel={false} />
          </div>
        </div>
      )}
      <div className="flex flex-1 flex-col p-6 pr-20">
        {tag && <p className="label text-ink-soft">{tag}</p>}
        <h3 className="h3 display mt-2">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{text}</p>
        {price && <p className="mt-auto pt-4 text-[0.95rem] font-bold tabular-nums">{price}</p>}
      </div>
      <Notch size={64} radius={20} bg="var(--color-paper)">
        <span className="grid size-10 place-items-center rounded-full bg-lime transition-transform group-hover:rotate-45">
          <ArrowUpRight width={18} height={18} />
        </span>
      </Notch>
    </Link>
  );
}

export function Checklist({ items, cols = 2 }: { items: string[]; cols?: 1 | 2 | 3 }) {
  const c = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3" }[cols];
  return (
    <ul className={`grid gap-3 ${c}`}>
      {items.map((i) => (
        <li key={i} className="flex gap-3 rounded-[20px] bg-paper p-4 ring-1 ring-line">
          <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full bg-lime ring-2 ring-navy/80" />
          <span className="text-[0.95rem] leading-relaxed">{i}</span>
        </li>
      ))}
    </ul>
  );
}

export function Steps({ items }: { items: { title: string; text: string }[] }) {
  return (
    <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {items.map((s, i) => (
        <li key={s.title} className="relative rounded-[28px] bg-paper p-6 ring-1 ring-line" data-reveal>
          <span className="display grid size-12 place-items-center rounded-full bg-lime text-[1.4rem]">{i + 1}</span>
          <h3 className="mt-5 text-[1.1rem] font-bold">{s.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{s.text}</p>
        </li>
      ))}
    </ol>
  );
}

export function Prose({ children }: { children: React.ReactNode }) {
  return <div className="prose-auvira max-w-[70ch] text-[1.02rem] leading-[1.75] [&_a]:underline [&_h2]:display [&_h2]:mb-3 [&_h2]:mt-12 [&_h2]:text-[1.8rem] [&_h2]:leading-tight [&_h3]:mb-2 [&_h3]:mt-8 [&_h3]:text-[1.15rem] [&_h3]:font-bold [&_li]:mb-1.5 [&_ol]:mb-5 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-5 [&_ul]:mb-5 [&_ul]:list-disc [&_ul]:pl-6">{children}</div>;
}
