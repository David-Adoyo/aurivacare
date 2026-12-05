"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getDb, schema } from "../db";
import { audit } from "../audit";
import { requireStaff } from "../auth/session";
import { PRICING_TAG, getPricing } from "../pricing";
import { STARTER_PRICING, type PricingConfig, type ServiceRule, type Unit } from "@/lib/pricing";
import type { ActionState } from "@/lib/action";
import { fail } from "./util";

const UNITS: Unit[] = ["rooms", "sqm", "seats", "fixed"];

function done(message: string): ActionState {
  updateTag(PRICING_TAG);
  for (const p of ["/admin/pricing", "/book", "/pricing"]) revalidatePath(p);
  return { ok: true, message };
}

/** Save every pricing rule from the Admin → Pricing form. */
export async function adminSavePricing(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const u = await requireStaff("settings", "write");
    const old = await getPricing();
    const errors: Record<string, string> = {};
    const num = (k: string, min: number, max: number, fallback: number) => {
      const raw = String(fd.get(k) ?? "").trim().replace(/,/g, "");
      if (raw === "") return fallback;
      const v = Number(raw);
      if (!Number.isFinite(v) || v < min || v > max) {
        errors[k] = `Enter a number from ${min} to ${max}.`;
        return fallback;
      }
      return v;
    };

    const services: Record<string, ServiceRule> = {};
    for (const [slug, r] of Object.entries(old.services)) {
      const unit = String(fd.get(`s.${slug}.unit`) ?? r.unit) as Unit;
      services[slug] = {
        unit: UNITS.includes(unit) ? unit : r.unit,
        baseHours: num(`s.${slug}.baseHours`, 0, 100, r.baseHours),
        perBedroomHours: num(`s.${slug}.perBedroomHours`, 0, 20, r.perBedroomHours),
        perBathroomHours: num(`s.${slug}.perBathroomHours`, 0, 20, r.perBathroomHours),
        sqmPerHour: num(`s.${slug}.sqmPerHour`, 0, 10000, r.sqmPerHour),
        perSeatHours: num(`s.${slug}.perSeatHours`, 0, 10, r.perSeatHours),
        suppliesKes: num(`s.${slug}.suppliesKes`, 0, 1_000_000, r.suppliesKes),
        minChargeKes: num(`s.${slug}.minChargeKes`, 0, 10_000_000, r.minChargeKes),
        maxTeam: Math.round(num(`s.${slug}.maxTeam`, 1, 50, r.maxTeam)),
        instant: fd.get(`s.${slug}.instant`) === "on",
      };
    }

    const addons = old.addons.map((a, i) => ({ name: a.name, priceKes: num(`a.${i}.priceKes`, 0, 1_000_000, a.priceKes), hours: num(`a.${i}.hours`, 0, 50, a.hours) }));

    const zones = [];
    for (let i = 0; i < old.zones.length + 1; i++) {
      const name = String(fd.get(`z.${i}.name`) ?? "").trim().slice(0, 40);
      const areas = String(fd.get(`z.${i}.areas`) ?? "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 100);
      if (!name && !areas.length) continue;
      if (!name) errors[`z.${i}.name`] = "Give the zone a name.";
      zones.push({ name, feeKes: num(`z.${i}.feeKes`, 0, 100_000, 0), areas });
    }

    const contractDiscountPct: Record<string, number> = {};
    for (const [f, v] of Object.entries(old.contractDiscountPct)) contractDiscountPct[f] = num(`d.${f}`, 0, 60, v);

    const cfg: PricingConfig = {
      labourKesPerHour: num("labourKesPerHour", 1, 100_000, old.labourKesPerHour),
      marginPct: num("marginPct", 0, 500, old.marginPct),
      roundToKes: Math.round(num("roundToKes", 1, 10_000, old.roundToKes)),
      maxHoursPerCleaner: num("maxHoursPerCleaner", 1, 12, old.maxHoursPerCleaner),
      condition: { light: num("condition.light", 0.3, 1.5, old.condition.light), normal: 1, heavy: num("condition.heavy", 1, 5, old.condition.heavy) },
      emptyFactor: num("emptyFactor", 0.3, 1.5, old.emptyFactor),
      weekendPct: num("weekendPct", 0, 200, old.weekendPct),
      defaultTravelKes: num("defaultTravelKes", 0, 100_000, old.defaultTravelKes),
      zones,
      addons,
      contractDiscountPct,
      instantLimits: {
        maxBedrooms: Math.round(num("lim.maxBedrooms", 0, 100, old.instantLimits.maxBedrooms)),
        maxBathrooms: Math.round(num("lim.maxBathrooms", 0, 100, old.instantLimits.maxBathrooms)),
        maxSqm: Math.round(num("lim.maxSqm", 0, 1_000_000, old.instantLimits.maxSqm)),
        maxSeats: Math.round(num("lim.maxSeats", 0, 1000, old.instantLimits.maxSeats)),
      },
      services,
    };
    if (Object.keys(errors).length) return { ok: false, errors, message: "Check the highlighted numbers." };

    const db = await getDb();
    const row = { config: cfg as unknown as Record<string, unknown>, updatedBy: u.id, updatedAt: new Date() };
    await db.insert(schema.pricingConfig).values({ id: "current", ...row }).onConflictDoUpdate({ target: schema.pricingConfig.id, set: row });
    await audit(u, "update", "pricing", "current", { labour: cfg.labourKesPerHour, margin: cfg.marginPct });
    return done("Pricing saved. New bookings use these numbers straight away.");
  } catch (e) {
    return fail(e);
  }
}

/** Go back to the starter numbers. */
export async function adminResetPricing(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const u = await requireStaff("settings", "write");
    if (fd.get("confirm") !== "on") return { ok: false, errors: { confirm: "Tick to confirm." }, message: "Tick the box to confirm the reset." };
    const db = await getDb();
    const row = { config: STARTER_PRICING as unknown as Record<string, unknown>, updatedBy: u.id, updatedAt: new Date() };
    await db.insert(schema.pricingConfig).values({ id: "current", ...row }).onConflictDoUpdate({ target: schema.pricingConfig.id, set: row });
    await audit(u, "update", "pricing", "current", { reset: true });
    return done("Pricing reset to the starter numbers.");
  } catch (e) {
    return fail(e);
  }
}
