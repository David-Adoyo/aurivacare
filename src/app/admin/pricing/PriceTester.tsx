"use client";
import { useMemo, useState } from "react";
import { CONDITIONS, priceJob, type Condition, type PricingConfig } from "@/lib/pricing";
import { PriceBreakdown } from "@/components/app/PriceBreakdown";

const field = "min-h-11 w-full rounded-[12px] border border-line bg-paper px-3 text-sm";

/** Try the saved rules on any job, the way the booking form will price it. */
export function PriceTester({ config, services }: { config: PricingConfig; services: { value: string; label: string }[] }) {
  const [v, setV] = useState({ serviceSlug: services[0]?.value ?? "", bedrooms: "2", bathrooms: "1", sizeSqm: "", seats: "", condition: "normal", empty: false, area: "Kilimani", date: "", addons: [] as string[] });
  const set = (k: string, x: unknown) => setV((o) => ({ ...o, [k]: x }));
  const n = (s: string) => (s === "" ? null : Number(s));
  const p = useMemo(
    () => priceJob(config, { ...v, bedrooms: n(v.bedrooms), bathrooms: n(v.bathrooms), sizeSqm: n(v.sizeSqm), seats: n(v.seats), condition: v.condition as Condition, date: v.date || null }),
    [config, v],
  );
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm sm:col-span-2"><span className="font-semibold">Service</span>
          <select className={field} value={v.serviceSlug} onChange={(e) => set("serviceSlug", e.target.value)}>{services.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
        </label>
        {(["bedrooms", "bathrooms", "sizeSqm", "seats"] as const).map((k) => (
          <label key={k} className="grid gap-1 text-sm"><span className="font-semibold">{{ bedrooms: "Bedrooms", bathrooms: "Bathrooms", sizeSqm: "Size (m²)", seats: "Sofa seats" }[k]}</span>
            <input className={field} inputMode="numeric" value={v[k]} onChange={(e) => set(k, e.target.value.replace(/[^\d]/g, ""))} />
          </label>
        ))}
        <label className="grid gap-1 text-sm"><span className="font-semibold">Condition</span>
          <select className={field} value={v.condition} onChange={(e) => set("condition", e.target.value)}>{CONDITIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
        </label>
        <label className="grid gap-1 text-sm"><span className="font-semibold">Area</span>
          <input className={field} value={v.area} onChange={(e) => set("area", e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm"><span className="font-semibold">Date (for weekend pricing)</span>
          <input type="date" className={field} value={v.date} onChange={(e) => set("date", e.target.value)} />
        </label>
        <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" className="size-5 accent-[var(--color-navy)]" checked={v.empty} onChange={(e) => set("empty", e.target.checked)} /> Empty property</label>
        <fieldset className="sm:col-span-2"><legend className="mb-1 text-sm font-semibold">Add-ons</legend>
          <div className="flex flex-wrap gap-2">
            {config.addons.map((a) => (
              <label key={a.name} className="flex items-center gap-2 rounded-full bg-mist px-3 py-1.5 text-sm">
                <input type="checkbox" className="accent-[var(--color-navy)]" checked={v.addons.includes(a.name)} onChange={(e) => set("addons", e.target.checked ? [...v.addons, a.name] : v.addons.filter((x) => x !== a.name))} /> {a.name}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="h-fit rounded-[16px] bg-mist p-4" aria-live="polite">
        {p ? (
          <>
            <p className="label text-ink-soft">{p.review.length ? "Estimate (staff check)" : "Instant price"}</p>
            <p className="display mt-1 text-[2rem]">KES {p.totalKes.toLocaleString("en-KE")}</p>
            <div className="mt-3"><PriceBreakdown p={p} /></div>
          </>
        ) : (
          <p className="text-sm text-ink-soft">No rule for this service.</p>
        )}
      </div>
    </div>
  );
}
