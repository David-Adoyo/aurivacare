import type { Metadata } from "next";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { getPricing } from "@/server/pricing";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, CardTitle, PageHead, Pill } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { adminResetPricing, adminSavePricing } from "@/server/actions/pricing";
import { findService } from "@/config/services";
import { CONTRACT_FREQUENCIES } from "@/lib/contracts";
import { priceJob, type PricingConfig, type ServiceRule } from "@/lib/pricing";
import { PriceTester } from "./PriceTester";
import { Num } from "./Num";

export const metadata: Metadata = { title: "Pricing · Admin", robots: { index: false } };

const kes = (n: number) => `KES ${n.toLocaleString("en-KE")}`;

/** A typical job for each kind of rule, priced with today's numbers. */
function example(cfg: PricingConfig, slug: string, r: ServiceRule) {
  const job =
    r.unit === "rooms" ? { bedrooms: 2, bathrooms: 1, label: "2 bed, 1 bath" }
    : r.unit === "sqm" ? { sizeSqm: 200, label: "200 m²" }
    : r.unit === "seats" ? { seats: 5, label: "5 seats" }
    : { label: "one job" };
  const p = priceJob(cfg, { serviceSlug: slug, area: "Kilimani", ...job });
  return p ? `${kes(p.totalKes)} (${job.label}, Zone A)` : "—";
}

export default async function AdminPricing() {
  const u = await guard("settings");
  if (!u) return <Forbidden />;
  const write = can(u.roles, "settings", "write");
  const cfg = await getPricing();
  const db = await getDb();
  const [saved] = await db.select().from(schema.pricingConfig).where(eq(schema.pricingConfig.id, "current"));

  // Accuracy: estimated visit length vs. actual check-in to check-out on completed work orders.
  const done = await db
    .select({ wo: schema.workOrders, b: schema.bookings })
    .from(schema.workOrders)
    .innerJoin(schema.bookings, eq(schema.workOrders.bookingId, schema.bookings.id))
    .where(and(isNotNull(schema.workOrders.checkInAt), isNotNull(schema.workOrders.checkOutAt), isNotNull(schema.bookings.priceBreakdown)))
    .orderBy(desc(schema.workOrders.checkOutAt))
    .limit(500);
  const acc = new Map<string, { jobs: number; est: number; actual: number }>();
  for (const { wo, b } of done) {
    const actual = (wo.checkOutAt!.getTime() - wo.checkInAt!.getTime()) / 3600e3;
    if (actual <= 0 || actual > 24 || !b.priceBreakdown) continue;
    const a = acc.get(b.serviceSlug) ?? { jobs: 0, est: 0, actual: 0 };
    a.jobs++;
    a.est += b.priceBreakdown.durationHours;
    a.actual += actual;
    acc.set(b.serviceSlug, a);
  }

  const slugs = Object.keys(cfg.services);
  const name = (slug: string) => findService(slug)?.service.name ?? slug;
  const th = "px-2 py-2 text-left text-xs font-semibold text-ink-soft";
  const td = "px-2 py-1.5 align-top";

  return (
    <>
      <PageHead eyebrow="System" title="Pricing">
        How bookings are priced automatically. The engine estimates cleaner-hours from the job, costs them, adds supplies and your margin, then add-ons, travel
        and any weekend surcharge, and rounds up. Ordinary jobs are priced instantly; anything outside the limits below gets an estimate that staff confirm.
        {saved ? null : <span className="mt-2 block font-semibold text-ink">These are starter numbers. Replace them with your real costs and timings.</span>}
      </PageHead>

      <Card className="mb-6">
        <CardTitle>Try a price</CardTitle>
        <p className="-mt-2 mb-4 text-sm text-ink-soft">Uses the saved numbers. Save changes below, then test again.</p>
        <PriceTester config={cfg} services={slugs.map((s) => ({ value: s, label: name(s) }))} />
      </Card>

      <ActionForm action={adminSavePricing} className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <Card>
          <CardTitle>Labour and margin</CardTitle>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                ["labourKesPerHour", "Cost per cleaner-hour (KES)", cfg.labourKesPerHour, "Wages, statutory deductions, uniform and transport to site, per hour."],
                ["marginPct", "Margin on cost (%)", cfg.marginPct, "Added to labour and supplies. 60 means price = cost × 1.6."],
                ["roundToKes", "Round prices up to (KES)", cfg.roundToKes, "For example 100 gives KES 3,200, not 3,163."],
                ["maxHoursPerCleaner", "Hours per cleaner per visit", cfg.maxHoursPerCleaner, "Used to size the team."],
                ["weekendPct", "Weekend surcharge (%)", cfg.weekendPct, "Saturday and Sunday bookings."],
                ["defaultTravelKes", "Travel fee outside zones (KES)", cfg.defaultTravelKes, "When the area is in no zone below."],
                ["condition.light", "Light condition × hours", cfg.condition.light, "Normal condition is always 1."],
                ["condition.heavy", "Heavy condition × hours", cfg.condition.heavy, "Heavy jobs are always checked by staff."],
                ["emptyFactor", "Empty property × hours", cfg.emptyFactor, "Room-based services only."],
              ] as const
            ).map(([k, label, v, hint]) => (
              <div key={k}>
                <label className="mb-1 block text-sm font-semibold" htmlFor={k}>{label}</label>
                <Num name={k} label={label} value={v} disabled={!write} />
                <p className="mt-1 text-xs text-ink-soft">{hint}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardTitle>Services</CardTitle>
          <p className="-mt-2 mb-4 text-sm text-ink-soft">
            Hours are cleaner-hours (two cleaners for two hours is four). Unit says how the job is measured: rooms (bedrooms and bathrooms, or m² if rooms are not given), m², sofa
            seats (plus carpet m²) or a fixed job. Services not listed here are always quoted by staff.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-sm">
              <thead>
                <tr className="border-b border-line">
                  {["Service", "Unit", "Base h", "h / bedroom", "h / bathroom", "m² per h", "h / seat", "Supplies KES", "Minimum KES", "Max team", "Instant", "Example"].map((h) => <th key={h} className={th}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {slugs.map((s) => {
                  const r = cfg.services[s];
                  return (
                    <tr key={s} className="border-b border-line/60">
                      <td className={`${td} min-w-[160px] font-semibold`}>{name(s)}</td>
                      <td className={td}>
                        <select name={`s.${s}.unit`} defaultValue={r.unit} aria-label={`${name(s)} unit`} disabled={!write} className="min-h-10 rounded-[10px] border border-line bg-paper px-2 text-sm">
                          {["rooms", "sqm", "seats", "fixed"].map((x) => <option key={x} value={x}>{x === "sqm" ? "m²" : x}</option>)}
                        </select>
                      </td>
                      {(["baseHours", "perBedroomHours", "perBathroomHours", "sqmPerHour", "perSeatHours", "suppliesKes", "minChargeKes", "maxTeam"] as const).map((k) => (
                        <td key={k} className={td}><Num name={`s.${s}.${k}`} label={`${name(s)} ${k}`} value={r[k]} disabled={!write} /></td>
                      ))}
                      <td className={`${td} text-center`}><input type="checkbox" name={`s.${s}.instant`} defaultChecked={r.instant} aria-label={`${name(s)} instant price`} disabled={!write} className="mt-2.5 size-5 accent-[var(--color-navy)]" /></td>
                      <td className={`${td} whitespace-nowrap pt-3 text-xs text-ink-soft`}>{example(cfg, s, r)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardTitle>Add-ons</CardTitle>
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line">{["Add-on", "Price KES", "Extra cleaner-hours"].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
              <tbody>
                {cfg.addons.map((a, i) => (
                  <tr key={a.name} className="border-b border-line/60">
                    <td className={`${td} pt-3 font-semibold`}>{a.name}</td>
                    <td className={td}><Num name={`a.${i}.priceKes`} label={`${a.name} price`} value={a.priceKes} disabled={!write} /></td>
                    <td className={td}><Num name={`a.${i}.hours`} label={`${a.name} hours`} value={a.hours} disabled={!write} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-ink-soft">Add-on prices are charged as set (no margin added). Their hours size the team.</p>
          </Card>

          <Card>
            <CardTitle>Contract discounts</CardTitle>
            <p className="-mt-2 mb-3 text-sm text-ink-soft">Taken off the one-time price to suggest a price per visit for regular cleaning contracts.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {CONTRACT_FREQUENCIES.map((f) => (
                <div key={f.value}>
                  <label className="mb-1 block text-sm font-semibold" htmlFor={`d.${f.value}`}>{f.label} (% off)</label>
                  <Num name={`d.${f.value}`} label={`${f.label} discount`} value={cfg.contractDiscountPct[f.value] ?? 0} disabled={!write} />
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card>
          <CardTitle>Travel zones</CardTitle>
          <p className="-mt-2 mb-4 text-sm text-ink-soft">The booking&apos;s area is matched against these lists. Separate areas with commas. Leave the last row empty, or fill it to add a zone; clear a row to remove it.</p>
          <div className="grid gap-4">
            {[...cfg.zones, { name: "", feeKes: 0, areas: [] }].map((z, i) => (
              <div key={i} className="grid gap-3 rounded-[14px] bg-mist p-3 sm:grid-cols-[160px_140px_1fr]">
                <div>
                  <label className="mb-1 block text-xs font-semibold" htmlFor={`z.${i}.name`}>Zone</label>
                  <input id={`z.${i}.name`} name={`z.${i}.name`} defaultValue={z.name} disabled={!write} placeholder="New zone" className="min-h-10 w-full rounded-[10px] border border-line bg-paper px-2.5 text-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold" htmlFor={`z.${i}.feeKes`}>Travel fee KES</label>
                  <Num name={`z.${i}.feeKes`} label={`Zone ${i + 1} fee`} value={z.feeKes || ""} disabled={!write} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold" htmlFor={`z.${i}.areas`}>Areas</label>
                  <textarea id={`z.${i}.areas`} name={`z.${i}.areas`} defaultValue={z.areas.join(", ")} disabled={!write} rows={2} className="w-full rounded-[10px] border border-line bg-paper px-2.5 py-2 text-sm" />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardTitle>Instant price limits</CardTitle>
          <p className="-mt-2 mb-4 text-sm text-ink-soft">Bigger jobs than this, heavy condition, commercial or construction premises, and services without “Instant” ticked get an estimate that staff confirm.</p>
          <div className="grid gap-4 sm:grid-cols-4">
            {(
              [
                ["lim.maxBedrooms", "Max bedrooms", cfg.instantLimits.maxBedrooms],
                ["lim.maxBathrooms", "Max bathrooms", cfg.instantLimits.maxBathrooms],
                ["lim.maxSqm", "Max m²", cfg.instantLimits.maxSqm],
                ["lim.maxSeats", "Max sofa seats", cfg.instantLimits.maxSeats],
              ] as const
            ).map(([k, label, v]) => (
              <div key={k}>
                <label className="mb-1 block text-sm font-semibold" htmlFor={k}>{label}</label>
                <Num name={k} label={label} value={v} disabled={!write} />
              </div>
            ))}
          </div>
        </Card>

        {write && (
          <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-[18px] bg-paper/95 p-3 shadow-[var(--shadow-lift)] ring-1 ring-line backdrop-blur">
            <SubmitButton className="btn btn-lime">Save pricing</SubmitButton>
            <p className="text-xs text-ink-soft">Applies to new bookings straight away. Existing prices do not change.</p>
          </div>
        )}
      </ActionForm>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardTitle>Are the timings right?</CardTitle>
          <p className="-mt-2 mb-4 text-sm text-ink-soft">
            Estimated visit length compared with real check-in to check-out on completed jobs. If jobs run longer than estimated, raise that service&apos;s hours; if shorter, lower them.
          </p>
          {acc.size === 0 ? (
            <p className="text-sm text-ink-soft">No finished jobs with check-in and check-out times yet. This fills in as teams complete work.</p>
          ) : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line">{["Service", "Jobs", "Estimated (avg h)", "Actual (avg h)", ""].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
              <tbody>
                {[...acc.entries()].map(([s, a]) => {
                  const est = a.est / a.jobs, act = a.actual / a.jobs, diff = est ? Math.round(((act - est) / est) * 100) : 0;
                  return (
                    <tr key={s} className="border-b border-line/60">
                      <td className={`${td} font-semibold`}>{name(s)}</td>
                      <td className={td}>{a.jobs}</td>
                      <td className={td}>{est.toFixed(1)}</td>
                      <td className={td}>{act.toFixed(1)}</td>
                      <td className={td}>{Math.abs(diff) < 10 ? <Pill tone="success">On target</Pill> : <Pill tone={diff > 0 ? "danger" : "neutral"}>{diff > 0 ? `${diff}% longer` : `${-diff}% shorter`}</Pill>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
        {write && saved && (
          <Card className="h-fit">
            <CardTitle>Start again</CardTitle>
            <p className="-mt-2 mb-3 text-sm text-ink-soft">Replace every number with the starter numbers.</p>
            <ActionForm action={adminResetPricing} className="grid gap-3">
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" className="mt-0.5 size-5 accent-[var(--color-navy)]" /> I want to reset all pricing</label>
              <SubmitButton className="btn btn-ghost">Reset to starter numbers</SubmitButton>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
