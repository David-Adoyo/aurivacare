/**
 * AUVIRA pricing engine. Pure and shared by the browser (live price in the
 * booking form) and the server (the price actually charged), so both always
 * agree. Every number here is a STARTER value: staff change them in
 * Admin → Pricing, which stores overrides in `pricing_config`.
 *
 * Method: estimate cleaner-hours from the job, cost them, add supplies,
 * add the margin, then add-ons, travel and weekend surcharge; round up and
 * apply the minimum charge.
 */

export type Unit = "rooms" | "sqm" | "seats" | "fixed";
export type Condition = "light" | "normal" | "heavy";

export type ServiceRule = {
  unit: Unit;
  /** Setup and fixed work, in cleaner-hours, for every job. */
  baseHours: number;
  perBedroomHours: number;
  perBathroomHours: number;
  /** m² one cleaner covers per hour (sqm unit, or rooms unit when only m² is given). 0 = not used. */
  sqmPerHour: number;
  perSeatHours: number;
  /** Products, fuel and equipment for one job, KES. */
  suppliesKes: number;
  minChargeKes: number;
  maxTeam: number;
  /** Price instantly when the job is ordinary; otherwise staff review it. */
  instant: boolean;
};

export type Addon = { name: string; priceKes: number; hours: number };
export type Zone = { name: string; feeKes: number; areas: string[] };

export type PricingConfig = {
  labourKesPerHour: number;
  marginPct: number;
  roundToKes: number;
  maxHoursPerCleaner: number;
  condition: Record<Condition, number>;
  emptyFactor: number;
  weekendPct: number;
  defaultTravelKes: number;
  zones: Zone[];
  addons: Addon[];
  contractDiscountPct: Record<string, number>;
  instantLimits: { maxBedrooms: number; maxBathrooms: number; maxSqm: number; maxSeats: number };
  services: Record<string, ServiceRule>;
};

const rooms = (baseHours: number, bed: number, bath: number, suppliesKes: number, minChargeKes: number, extra: Partial<ServiceRule> = {}): ServiceRule => ({
  unit: "rooms", baseHours, perBedroomHours: bed, perBathroomHours: bath, sqmPerHour: 25, perSeatHours: 0, suppliesKes, minChargeKes, maxTeam: 4, instant: true, ...extra,
});
const area = (baseHours: number, sqmPerHour: number, suppliesKes: number, minChargeKes: number, extra: Partial<ServiceRule> = {}): ServiceRule => ({
  unit: "sqm", baseHours, perBedroomHours: 0, perBathroomHours: 0, sqmPerHour, perSeatHours: 0, suppliesKes, minChargeKes, maxTeam: 4, instant: true, ...extra,
});
const fixed = (baseHours: number, suppliesKes: number, minChargeKes: number, extra: Partial<ServiceRule> = {}): ServiceRule => ({
  unit: "fixed", baseHours, perBedroomHours: 0, perBathroomHours: 0, sqmPerHour: 0, perSeatHours: 0, suppliesKes, minChargeKes, maxTeam: 2, instant: true, ...extra,
});

/** Starter numbers. Replace them with your own in Admin → Pricing. */
export const STARTER_PRICING: PricingConfig = {
  labourKesPerHour: 350,
  marginPct: 60,
  roundToKes: 100,
  maxHoursPerCleaner: 5,
  condition: { light: 0.85, normal: 1, heavy: 1.4 },
  emptyFactor: 0.85,
  weekendPct: 10,
  defaultTravelKes: 500,
  zones: [
    { name: "Zone A", feeKes: 300, areas: ["Kilimani", "Kileleshwa", "Lavington", "Westlands", "Parklands", "Upper Hill", "Hurlingham", "Riverside", "Nairobi CBD", "Ngong Road", "Spring Valley", "Loresho", "Kitisuru"] },
    { name: "Zone B", feeKes: 500, areas: ["Karen", "Langata", "South B", "South C", "Runda", "Muthaiga", "Gigiri", "Rosslyn", "Kasarani", "Roysambu", "Embakasi", "Ruaka"] },
    { name: "Zone C", feeKes: 800, areas: ["Syokimau", "Ruiru", "Kiambu", "Thika", "Rongai", "Kitengela", "Athi River", "Ngong", "Juja", "Limuru"] },
  ],
  addons: [
    { name: "Inside oven", priceKes: 800, hours: 1 },
    { name: "Inside fridge", priceKes: 600, hours: 0.75 },
    { name: "Interior windows", priceKes: 1000, hours: 1.25 },
    { name: "Balcony", priceKes: 500, hours: 0.5 },
    { name: "Laundry & ironing", priceKes: 1200, hours: 2 },
    { name: "Inside cabinets", priceKes: 900, hours: 1 },
    { name: "Wall spot-cleaning", priceKes: 700, hours: 1 },
  ],
  contractDiscountPct: { weekdays: 20, three_weekly: 15, twice_weekly: 12, weekly: 10, fortnightly: 5, monthly: 0 },
  instantLimits: { maxBedrooms: 5, maxBathrooms: 5, maxSqm: 300, maxSeats: 15 },
  services: {
    "regular-cleaning": rooms(1.5, 1, 0.75, 300, 2500),
    "deep-cleaning": rooms(3, 2.5, 1.5, 600, 5000),
    "move-out-cleaning": rooms(3, 2.75, 1.75, 600, 5500),
    "tenant-changeover": rooms(3, 2.75, 1.75, 600, 5500),
    "airbnb-turnover": rooms(1, 0.75, 0.5, 200, 1800),
    "laundry-and-ironing": fixed(3, 150, 2000),
    "sofa-carpet-cleaning": { unit: "seats", baseHours: 0.5, perBedroomHours: 0, perBathroomHours: 0, sqmPerHour: 8, perSeatHours: 0.4, suppliesKes: 500, minChargeKes: 2500, maxTeam: 2, instant: true },
    "window-cleaning": rooms(1, 0.75, 0.25, 200, 2500),
    "floor-care": area(1, 20, 800, 4000),
    "lawn-mowing": area(0.5, 150, 200, 2000),
    "hedge-trimming": area(1, 60, 200, 2500),
    "compound-cleaning": area(1, 100, 200, 2500),
    "garden-maintenance": area(1, 80, 300, 3000),
    "gutter-cleaning": area(1.5, 40, 300, 3500, { instant: false }),
    "solar-panel-cleaning": area(1, 25, 200, 3500, { instant: false }),
    "water-tank-cleaning": fixed(3, 600, 4500, { instant: false }),
  },
};

/** Stored overrides on top of the starter numbers (per service rule merged field by field). */
export function mergePricing(saved: Partial<PricingConfig> | null | undefined): PricingConfig {
  if (!saved) return STARTER_PRICING;
  const services = { ...STARTER_PRICING.services };
  for (const [slug, r] of Object.entries(saved.services ?? {})) services[slug] = { ...(services[slug] ?? fixed(2, 0, 2000)), ...r };
  return {
    ...STARTER_PRICING,
    ...saved,
    condition: { ...STARTER_PRICING.condition, ...saved.condition },
    contractDiscountPct: { ...STARTER_PRICING.contractDiscountPct, ...saved.contractDiscountPct },
    instantLimits: { ...STARTER_PRICING.instantLimits, ...saved.instantLimits },
    zones: saved.zones ?? STARTER_PRICING.zones,
    addons: saved.addons ?? STARTER_PRICING.addons,
    services,
  };
}

export type PriceInput = {
  serviceSlug: string;
  propertyType?: string;
  bedrooms?: number | null;
  bathrooms?: number | null;
  sizeSqm?: number | null;
  seats?: number | null;
  condition?: Condition;
  empty?: boolean;
  addons?: string[];
  area?: string;
  date?: string | null;
};

export type PriceLine = { label: string; kes: number };
export type PriceResult = {
  totalKes: number;
  lines: PriceLine[];
  hours: number;
  team: number;
  durationHours: number;
  zone: string;
  /** Empty = the price can be confirmed instantly. Otherwise why staff should review it. */
  review: string[];
};

const r1 = (n: number) => Math.round(n * 10) / 10;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

export function zoneFor(cfg: PricingConfig, area: string | undefined): { name: string; feeKes: number } {
  const a = (area ?? "").trim().toLowerCase();
  if (a) for (const z of cfg.zones) if (z.areas.some((x) => a.includes(x.toLowerCase()) || x.toLowerCase().includes(a))) return { name: z.name, feeKes: z.feeKes };
  return { name: a ? "Other areas" : "Area not given", feeKes: cfg.defaultTravelKes };
}

export const isWeekend = (date: string | null | undefined) => {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(`${date}T12:00:00Z`).getUTCDay();
  return d === 0 || d === 6;
};

/** Price a one-time job. Returns null when the service has no pricing rule (quote only). */
export function priceJob(cfg: PricingConfig, input: PriceInput): PriceResult | null {
  const rule = cfg.services[input.serviceSlug];
  if (!rule) return null;
  const review: string[] = [];
  const bed = num(input.bedrooms), bath = num(input.bathrooms), sqm = num(input.sizeSqm), seats = num(input.seats);

  // 1. Cleaner-hours for the core job
  let core = rule.baseHours;
  let sizeLabel = "";
  if (rule.unit === "rooms") {
    if (input.bedrooms != null || input.bathrooms != null) {
      core += rule.perBedroomHours * bed + rule.perBathroomHours * bath;
      sizeLabel = `${bed} bed, ${bath} bath`;
    } else if (sqm && rule.sqmPerHour) {
      core += sqm / rule.sqmPerHour;
      sizeLabel = `${sqm} m²`;
    } else review.push("Number of rooms or size not given");
  } else if (rule.unit === "sqm") {
    if (sqm && rule.sqmPerHour) {
      core += sqm / rule.sqmPerHour;
      sizeLabel = `${sqm} m²`;
    } else review.push("Area in m² not given");
  } else if (rule.unit === "seats") {
    if (seats || sqm) {
      core += seats * rule.perSeatHours + (sqm && rule.sqmPerHour ? sqm / rule.sqmPerHour : 0);
      sizeLabel = [seats && `${seats} seats`, sqm && `${sqm} m² carpet`].filter(Boolean).join(", ");
    } else review.push("Number of seats or carpet size not given");
  }
  const cond = input.condition ?? "normal";
  core *= cfg.condition[cond] ?? 1;
  if (input.empty && rule.unit === "rooms") core *= cfg.emptyFactor;

  // 2. Cost and margin for the core job
  const margin = 1 + cfg.marginPct / 100;
  const coreKes = (core * cfg.labourKesPerHour + rule.suppliesKes) * margin;

  // 3. Add-ons, travel, weekend
  const addons = (input.addons ?? []).map((n) => cfg.addons.find((a) => a.name === n)).filter((a): a is Addon => !!a);
  const addonKes = addons.reduce((s, a) => s + a.priceKes, 0);
  const hours = core + addons.reduce((s, a) => s + a.hours, 0);
  const zone = zoneFor(cfg, input.area);
  const weekend = isWeekend(input.date) ? (coreKes + addonKes) * (cfg.weekendPct / 100) : 0;

  const round = (n: number) => Math.ceil(n / Math.max(1, cfg.roundToKes)) * Math.max(1, cfg.roundToKes);
  let coreLine = round(coreKes);
  const subtotal = coreLine + addonKes + round(weekend) + zone.feeKes;
  // The minimum charge tops up the core line so the breakdown still adds up.
  if (subtotal < rule.minChargeKes) coreLine += rule.minChargeKes - subtotal;

  const lines: PriceLine[] = [{ label: `Cleaning${sizeLabel ? ` (${sizeLabel}${cond !== "normal" ? `, ${cond} condition` : ""})` : ""}`, kes: coreLine }];
  for (const a of addons) lines.push({ label: a.name, kes: a.priceKes });
  if (weekend) lines.push({ label: `Weekend (+${cfg.weekendPct}%)`, kes: round(weekend) });
  lines.push({ label: `Travel (${zone.name})`, kes: zone.feeKes });
  const totalKes = lines.reduce((s, l) => s + l.kes, 0);

  const team = Math.min(rule.maxTeam, Math.max(1, Math.ceil(hours / cfg.maxHoursPerCleaner)));

  // 4. Can it be confirmed instantly?
  const L = cfg.instantLimits;
  if (!rule.instant) review.push("This service is always checked by our team");
  if (cond === "heavy") review.push("Heavy condition");
  if (bed > L.maxBedrooms) review.push(`More than ${L.maxBedrooms} bedrooms`);
  if (bath > L.maxBathrooms) review.push(`More than ${L.maxBathrooms} bathrooms`);
  if (sqm > L.maxSqm) review.push(`Larger than ${L.maxSqm} m²`);
  if (seats > L.maxSeats) review.push(`More than ${L.maxSeats} seats`);
  if (input.propertyType && /construction|commercial|outdoor/i.test(input.propertyType) && rule.unit === "rooms") review.push(`${input.propertyType} property`);
  if (hours / team > 10) review.push("Longer than one working day");

  return { totalKes, lines, hours: r1(hours), team, durationHours: r1(hours / team), zone: zone.name, review };
}

/** Reference area for public "from" prices: central Nairobi (Zone A). */
export const FROM_PRICE_AREA = "Kilimani";

/**
 * Public "from" price: a small, typical job in central Nairobi on a weekday, with today's rules.
 * Null when the service has no pricing rule (quoted after a check).
 */
export function fromPrice(cfg: PricingConfig, serviceSlug: string): { kes: number; label: string; phrase: string } | null {
  const r = cfg.services[serviceSlug];
  if (!r) return null;
  const job: Partial<PriceInput> & { label: string } =
    r.unit === "rooms" ? { bedrooms: 1, bathrooms: 1, label: "1-bedroom home" } : r.unit === "sqm" ? { sizeSqm: 100, label: "100 m²" } : r.unit === "seats" ? { seats: 3, label: "3-seat sofa" } : { label: "per visit" };
  const { label, ...input } = job;
  const p = priceJob(cfg, { serviceSlug, area: FROM_PRICE_AREA, ...input });
  const phrase = r.unit === "rooms" ? "for a 1-bedroom home" : r.unit === "sqm" ? "for 100 m²" : r.unit === "seats" ? "for a 3-seat sofa" : "per visit";
  return p ? { kes: p.totalKes, label, phrase } : null;
}

/** Suggested price per visit for a regular cleaning contract. */
export function priceContractVisit(cfg: PricingConfig, input: PriceInput & { frequency: string }) {
  const one = priceJob(cfg, { ...input, date: null });
  if (!one) return null;
  const pct = cfg.contractDiscountPct[input.frequency] ?? 0;
  const visitKes = Math.ceil((one.totalKes * (1 - pct / 100)) / Math.max(1, cfg.roundToKes)) * Math.max(1, cfg.roundToKes);
  return { visitKes, discountPct: pct, oneTimeKes: one.totalKes, team: one.team, durationHours: one.durationHours };
}

export const CONDITIONS: { value: Condition; label: string; hint: string }[] = [
  { value: "light", label: "Light", hint: "Tidy, cleaned recently" },
  { value: "normal", label: "Normal", hint: "Everyday use" },
  { value: "heavy", label: "Heavy", hint: "Very dirty, post-party or long neglected" },
];
