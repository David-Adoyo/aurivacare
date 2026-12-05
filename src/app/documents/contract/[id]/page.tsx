import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { getBusiness } from "@/server/business";
import { documentViewer, logDocument, staffCan } from "@/server/documents";
import { DocPage, DocSheet, Signature } from "@/components/docs/DocShell";
import { findService } from "@/config/services";
import { formatDate, formatKES } from "@/lib/format";
import { accessLabel, frequencyOf } from "@/lib/contracts";

export const metadata: Metadata = { title: "Cleaning contract", robots: { index: false } };

export default async function ContractDocument({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await documentViewer(`/documents/contract/${id}`);
  const db = await getDb();
  const [c] = await db.select().from(schema.cleaningContracts).where(eq(schema.cleaningContracts.id, id));
  if (!c || !c.number || c.status === "requested") notFound();
  const staff = staffCan(u, "contracts");
  if (!staff && c.customerId !== u.id) notFound();
  await logDocument(u, "contract", c.id);
  const b = await getBusiness();
  const service = findService(c.serviceSlug)?.service.name ?? c.serviceSlug;
  const freq = frequencyOf(c.frequency);
  const terms = [
    ...(b.str("CONTRACT_TERMS") ?? "").split("\n").map((t) => t.trim()).filter(Boolean),
    ...(c.extraTerms ?? "").split("\n").map((t) => t.trim()).filter(Boolean),
  ];
  const notice = b.values.CONTRACT_NOTICE_DAYS;
  const stamp = { active: "Accepted", paused: "Paused", ended: "Ended", cancelled: "Cancelled", declined: "Declined" }[c.status as "active"];
  const back = staff ? { href: `/admin/contracts/${c.id}`, label: "Back to contract" } : { href: `/account/contracts/${c.id}`, label: "Back to your contract" };
  return (
    <DocPage b={b} back={back} title={`${c.number} AUVIRA CARE cleaning contract`}>
      <DocSheet b={b} docLabel="Cleaning contract" reference={c.number}>
        {stamp && (
          <p className={`absolute right-[16mm] top-[40mm] rotate-[-8deg] rounded-[6px] border-[2.5px] px-3 py-1 text-[13pt] font-extrabold uppercase tracking-[0.18em] ${c.status === "active" ? "border-[#6f7a0f] text-[#6f7a0f]" : "border-ink-soft/60 text-ink-soft/70"}`}>
            {stamp}
          </p>
        )}
        <div className="grid grid-cols-[1.3fr_1fr] gap-[10mm]">
          <div>
            <p className="label text-[7.5pt] text-ink-soft">Agreement with</p>
            <p className="mt-1.5 text-[11pt] font-bold">{c.organisation ?? c.contactName}</p>
            {c.organisation && <p>Attn: {c.contactName}</p>}
            <p>{c.address}</p>
            <p>{c.area}, Nairobi</p>
            <p className="text-ink-soft">{[c.contactPhone, c.contactEmail].filter(Boolean).join(" · ")}</p>
          </div>
          <dl className="grid h-fit grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-[10px] bg-mist p-[5mm] text-[9pt]">
            <dt className="text-ink-soft">Contract no.</dt><dd className="text-right font-semibold">{c.number}</dd>
            <dt className="text-ink-soft">Issued</dt><dd className="text-right">{c.offeredAt ? formatDate(c.offeredAt) : "—"}</dd>
            <dt className="text-ink-soft">Starts</dt><dd className="text-right font-semibold">{c.startDate ? formatDate(c.startDate) : "—"}</dd>
            <dt className="text-ink-soft">Ends</dt><dd className="text-right font-semibold">{c.endDate ? formatDate(c.endDate) : "—"}</dd>
            <dt className="text-ink-soft">Your reference</dt><dd className="text-right">{c.ref}</dd>
          </dl>
        </div>

        <div className="mt-[6mm]">
          <p className="label text-[7.5pt] text-ink-soft">Service</p>
          <p className="mt-1 text-[12pt] font-bold">{/^regular/i.test(service) ? service : `Regular ${service.toLowerCase()}`}, {c.termMonths}-month contract</p>
          {c.scope && <p className="mt-1 whitespace-pre-line"><span className="font-semibold">Each visit includes:</span> {c.scope}</p>}
        </div>

        <div className="mt-[5mm] grid grid-cols-[1fr_68mm] items-start gap-[7mm]">
        <table className="w-full text-[9.5pt]">
          <tbody>
            {[
              ["How often", `${freq?.label ?? c.frequency}${c.visitDays.length ? `, on ${c.visitDays.join(", ")}` : ""}`],
              ["Time window", c.timeWindow ?? "Agreed with you"],
              ["Property", `${c.propertyType}${c.bedrooms != null ? ` · ${c.bedrooms} rooms` : ""}${c.bathrooms != null ? ` · ${c.bathrooms} bathrooms` : ""}${c.sizeSqm ? ` · ${c.sizeSqm} m²` : ""}`],
              ["Access and supervision", `${accessLabel(c.access)}${c.onsiteName ? `: ${c.onsiteName}, ${c.onsitePhone}` : ""}`],
              ["Term", `${c.termMonths} months, ${c.startDate ? formatDate(c.startDate) : "—"} to ${c.endDate ? formatDate(c.endDate) : "—"}`],
              ["Notice to end early", notice ? `${notice} days in writing, either side` : "In writing, either side"],
            ].map(([k, v]) => (
              <tr key={k} className="border-b border-line align-top">
                <th scope="row" className="w-[36mm] py-1.5 pr-3 text-left font-semibold text-ink-soft">{k}</th>
                <td className="py-1.5">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="break-inside-avoid">
          <dl className="grid grid-cols-2 gap-y-1 rounded-[10px] bg-mist p-[4mm] text-[9.5pt]">
            <dt className="text-ink-soft">Price per visit</dt><dd className="text-right font-semibold">{formatKES(c.visitCents)}</dd>
            <dt className="text-ink-soft">Average visits a month</dt><dd className="text-right">{freq?.perMonth ?? 1}</dd>
            <dt className="col-span-2 mt-1.5 flex items-center justify-between rounded-[8px] bg-navy px-3 py-2 text-white">
              <span className="font-semibold">About a month</span>
              <span className="text-[13pt] font-extrabold text-lime">{formatKES(c.monthlyCents)}</span>
            </dt>
            <dd className="col-span-2 mt-1 text-[8pt] text-ink-soft">Each month is invoiced for the visits scheduled in it, at the price per visit.</dd>
          </dl>
        </div>
        </div>

        {terms.length > 0 && (
          <div className="mt-[5mm] break-inside-avoid text-[9pt]">
            <p className="label text-[7.5pt] text-ink-soft">Terms</p>
            <ol className="mt-1.5 list-decimal space-y-0.5 pl-4 text-ink-soft">
              {terms.map((t) => <li key={t}>{t}</li>)}
            </ol>
          </div>
        )}

        <Signature
          b={b}
          right={
            <div>
              <p className="text-ink-soft">Accepted by the client</p>
              {c.acceptedAt ? (
                <>
                  <p className="mt-[5mm] font-display text-[14pt] italic">{c.acceptedName}</p>
                  <div className="mt-1 border-b border-ink/60" />
                  <p className="mt-1.5 text-ink-soft">Accepted online on {formatDate(c.acceptedAt)}</p>
                </>
              ) : (
                <>
                  <div className="mt-[11mm] border-b border-ink/60" />
                  <p className="mt-1.5 grid grid-cols-2 gap-4 text-ink-soft"><span>Name and signature</span><span>Date</span></p>
                  <p className="mt-2 text-[8pt] text-ink-soft">Or accept online in your AUVIRA CARE account.</p>
                </>
              )}
            </div>
          }
        />
      </DocSheet>
    </DocPage>
  );
}
