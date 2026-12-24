import { CHAIRMAN_SIGNATURE } from "@/assets/chairman-signature";
import Link from "next/link";
import { Mark } from "@/components/ui/Wordmark";
import { isProduction, type Business } from "@/config/business";
import { PrintButton } from "./PrintButton";

/** Company block values used on every branded document. */
export function companyLines(b: Business) {
  const domain = b.str("DOMAIN");
  return {
    // Templates carry the brand; the registered entity stays in Settings and prints on tax documents.
    name: "AUVIRA",
    lines: [b.str("OFFICE_ADDRESS"), b.str("PHONE"), b.str("SUPPORT_EMAIL"), domain ? `www.${domain.replace(/^www\./, "")}` : null].filter(Boolean) as string[],
    kraPin: b.str("KRA_PIN"),
    /** Tax documents name the registered business behind the brand. */
    tradingLine: b.str("LEGAL_ENTITY") ? `AUVIRA is a trading name of ${b.str("LEGAL_ENTITY")}` : null,
    website: domain ? `www.${domain.replace(/^www\./, "")}` : null,
  };
}

/** Page chrome around a document: toolbar on screen, plain A4 sheet when printed. */
export function DocPage({ back, children, title, b, note, tax = false }: { back: { href: string; label: string }; children: React.ReactNode; title: string; b: Business; note?: React.ReactNode; tax?: boolean }) {
  // The KRA PIN prints only on tax documents (invoices, receipts, credit notes).
  const missing = (["LEGAL_ENTITY", ...(tax ? (["KRA_PIN"] as const) : []), "PHONE", "SUPPORT_EMAIL"] as const).filter((k) => !b.str(k));
  return (
    <div className="doc-page min-h-screen bg-mist px-4 pb-16 pt-28 sm:px-8">
      <div className="no-print mx-auto mb-5 flex max-w-[210mm] flex-wrap items-center justify-between gap-3">
        <Link href={back.href} className="text-sm font-semibold underline-offset-4 hover:underline">← {back.label}</Link>
        <PrintButton title={title} />
      </div>
      {missing.length > 0 && (
        <p className="no-print mx-auto mb-5 max-w-[210mm] rounded-[14px] border border-dashed border-navy/40 bg-paper px-4 py-3 text-sm">
          <span className="font-semibold">Add your company details</span> ({missing.map((k) => ({ LEGAL_ENTITY: "company name", KRA_PIN: "KRA PIN", PHONE: "phone", SUPPORT_EMAIL: "email" })[k]).join(", ")}) in Admin → Settings so they print on every document.
        </p>
      )}
      {note && <div className="no-print mx-auto mb-5 max-w-[210mm]">{note}</div>}
      {children}
    </div>
  );
}

/** The A4 sheet: letterhead, content, footer. */
export function DocSheet({ b, docLabel, reference, children, tradingName = false }: { b: Business; docLabel?: string; reference?: string; children: React.ReactNode; tradingName?: boolean }) {
  const c = companyLines(b);
  const trading = tradingName ? c.tradingLine : null;
  // Seller PIN on tax documents only; quotations, letters and contracts leave it off.
  const pin = tradingName ? c.kraPin : null;
  return (
    <article className="doc-print doc-sheet relative isolate mx-auto flex min-h-[297mm] w-full max-w-[210mm] flex-col overflow-hidden bg-white text-[10.5pt] leading-[1.55] text-ink shadow-[var(--shadow-lift)]">
      <Mark className="doc-watermark pointer-events-none absolute left-1/2 top-[54%] -z-10 h-[125mm] w-[125mm] -translate-x-1/2 -translate-y-1/2 opacity-[0.045]" />
      <div className="h-[6px] bg-navy" aria-hidden>
        <div className="h-full w-[34%] bg-lime" />
      </div>
      <header className="flex items-start justify-between gap-8 px-[16mm] pb-[5mm] pt-[9mm]">
        <div>
          <span className="inline-flex items-center gap-[0.5em] whitespace-nowrap text-[15pt] font-extrabold tracking-[0.22em]">
            <Mark className="h-[1.45em] w-[1.45em]" />
            <span>
              AUVIRA
            </span>
          </span>
          <p className="mt-2 text-[8.5pt] tracking-wide text-ink-soft">Professional cleaning. Trusted people. Better spaces.</p>
        </div>
        <div className="text-right text-[8.5pt] leading-[1.6] text-ink-soft">
          <p className="text-[9.5pt] font-bold text-ink">{c.name}</p>
          {trading && <p className="text-[7.5pt] italic">{trading}</p>}
          {c.lines.map((l) => <p key={l}>{l}</p>)}
          {pin && <p>KRA PIN {pin}</p>}
        </div>
      </header>
      {docLabel ? (
        <div className="mx-[16mm] flex items-end justify-between gap-6 border-b-2 border-navy pb-[2.5mm]">
          <p className="display text-[20pt] leading-none tracking-[-0.02em]">{docLabel}</p>
          {reference && <p className="font-mono text-[9pt] font-semibold text-ink-soft">{reference}</p>}
        </div>
      ) : (
        <div className="mx-[16mm] flex justify-end border-b-2 border-navy pb-[2mm]">
          {reference && <p className="font-mono text-[8.5pt] font-semibold text-ink-soft">Ref: {reference}</p>}
        </div>
      )}
      <div className="flex-1 px-[16mm] pb-[8mm] pt-[6mm]">{children}</div>
      <footer className="doc-footer mt-auto flex items-center justify-between gap-6 bg-navy px-[16mm] py-[4.5mm] text-[7.5pt] text-white/80">
        <span>
          <span className="font-semibold text-white">{trading ?? c.name}</span>
          {pin && <> · KRA PIN {pin}</>}
          {c.website && <> · {c.website}</>}
        </span>
        <span className="flex items-center gap-2 text-lime">
          <Mark className="h-[11px] w-[11px]" a="#ffffff" />
          Nairobi, Kenya
        </span>
      </footer>
      {!isProduction && <span className="no-print absolute right-3 top-4 rounded-full bg-lime px-2 py-0.5 text-[7pt] font-bold uppercase tracking-wider">Preview</span>}
    </article>
  );
}

/** Signature block used on quotations and letters. */
export function Signature({ b, label = "For and on behalf of", right }: { b: Business; label?: string; right?: React.ReactNode }) {
  const c = companyLines(b);
  const signatory = b.str("SIGNATORY_NAME");
  const signed = signatory?.trim().toLowerCase() === CHAIRMAN_SIGNATURE.name.toLowerCase();
  return (
    <div className="mt-[7mm] grid grid-cols-2 gap-[12mm] break-inside-avoid text-[9.5pt]">
      <div>
        <p className="text-ink-soft">{label} {c.name}</p>
        {signed ? (
          // eslint-disable-next-line @next/next/no-img-element -- inline data image, printed as-is
          <img src={CHAIRMAN_SIGNATURE.src} alt={`Signature of ${signatory}`} width={CHAIRMAN_SIGNATURE.width} height={CHAIRMAN_SIGNATURE.height} className="-mb-[2mm] mt-[1mm] h-[14mm] w-auto" />
        ) : (
          <div className="mt-[11mm]" />
        )}
        <div className="border-b border-ink/60" />
        <p className="mt-1.5 font-semibold">{signatory ?? "Authorised signatory"}</p>
        {b.str("SIGNATORY_TITLE") && <p className="text-ink-soft">{b.str("SIGNATORY_TITLE")}</p>}
      </div>
      {right}
    </div>
  );
}
