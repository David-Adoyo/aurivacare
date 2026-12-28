import { cacheLife, cacheTag } from "next/cache";
import { getDb, schema } from "./db";
import {
  businessDefaults,
  EDITABLE_KEYS,
  isProduction,
  makeBusiness,
  type BusinessValues,
  type TokenKey,
  type TokenValue,
} from "@/config/business";

export const BUSINESS_TAG = "business";

/**
 * Business values = code defaults, overridden by what staff saved in
 * Admin → Settings. Coverage comes from the active service areas.
 * Cached until an Admin save calls updateTag(BUSINESS_TAG).
 */
export async function loadBusinessValues(): Promise<BusinessValues> {
  "use cache";
  cacheTag(BUSINESS_TAG);
  let rows: (typeof schema.businessSettings.$inferSelect)[];
  let areas: (typeof schema.serviceAreas.$inferSelect)[];
  try {
    const db = await getDb();
    [rows, areas] = await Promise.all([
      db.select().from(schema.businessSettings),
      db.select().from(schema.serviceAreas),
    ]);
    cacheLife("hours");
  } catch (e) {
    // Database unreachable (e.g. during a build): use the defaults only for
    // seconds, so a short database hiccup never leaves the site on defaults.
    console.error(
      "Business settings unavailable, using defaults:",
      e instanceof Error ? e.message : e,
    );
    cacheLife("seconds");
    return { ...businessDefaults };
  }
  const v: BusinessValues = { ...businessDefaults };
  for (const r of rows) {
    if (EDITABLE_KEYS.has(r.key as TokenKey))
      v[r.key as TokenKey] = (r.value ?? null) as TokenValue;
  }
  const names = areas
    .filter((a) => a.active && !(isProduction && a.isDemo))
    .map((a) => a.name)
    .sort();
  v.SERVICE_AREAS = names.length ? names : businessDefaults.SERVICE_AREAS;
  return v;
}

export async function getBusiness() {
  return makeBusiness(await loadBusinessValues());
}
