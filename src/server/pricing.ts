import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import { mergePricing, type PricingConfig } from "@/lib/pricing";

export const PRICING_TAG = "pricing";

/** Live pricing rules: starter numbers overridden by what staff saved in Admin → Pricing. */
export async function getPricing(): Promise<PricingConfig> {
  "use cache";
  cacheTag(PRICING_TAG);
  try {
    const db = await getDb();
    const [row] = await db.select().from(schema.pricingConfig).where(eq(schema.pricingConfig.id, "current"));
    cacheLife("hours");
    return mergePricing(row?.config as Partial<PricingConfig> | undefined);
  } catch (e) {
    console.error("Pricing unavailable, using starter numbers:", e instanceof Error ? e.message : e);
    cacheLife("minutes");
    return mergePricing(null);
  }
}
