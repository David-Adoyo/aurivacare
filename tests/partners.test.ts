import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { DEMO_PHONES } from "@/server/db/seed";
import { createQuoteRequest } from "@/server/services/commerce";
import {
  awardOpportunity, eligibleOpportunities, opportunityForPartner, partnerForUser, publishOpportunity, signOff, submitQuotation,
  checkIn, submitCompletion,
} from "@/server/services/partners";
import { quoteSchema, quotationSchema } from "@/lib/schemas";

async function userByPhone(phone: string) {
  const db = await getDb();
  const [u] = await db.select().from(schema.users).where(eq(schema.users.phone, phone));
  return { id: u.id, roles: ["partner"] };
}
const ops = { id: "ops-test", roles: ["operations"] };

describe("partner marketplace", () => {
  it("masks client data until award; unverified partners see nothing", async () => {
    const cust = await userByPhone(DEMO_PHONES.customer);
    const qr = await createQuoteRequest({ ...cust, roles: ["customer"] }, quoteSchema.parse({
      contactName: "Secret Client", contactPhone: "0722 123 456", projectType: "Office", area: "Westlands",
      siteAddress: "Secret Tower, 9th Floor", scope: "Weekly office deep clean, carpets and kitchen degreasing included.",
      organisation: "Secret Corp",
    }));
    const opp = await publishOpportunity(ops, {
      quoteRequestId: qr.id, serviceSlug: "office-cleaning", area: "Westlands", clientType: "Commercial office",
      deadline: "2099-12-31", requiredBadges: ["verified_business"], summary: "Weekly office clean, approx. 600 m².",
    });

    const p1u = await userByPhone(DEMO_PHONES.partner);
    const p2u = await userByPhone(DEMO_PHONES.partner2);
    const p1 = (await partnerForUser(p1u.id))!;
    const p2 = (await partnerForUser(p2u.id))!;

    const list = await eligibleOpportunities(p1.id);
    const seen = list.find((o) => o.id === opp.id)!;
    expect(seen).toBeTruthy();
    const json = JSON.stringify(list);
    expect(json).not.toContain("Secret");
    expect(json).not.toContain("0722");
    expect(json).not.toContain("254722");
    expect(Object.keys(seen)).not.toContain("quoteRequestId");

    expect(await eligibleOpportunities(p2.id)).toEqual([]); // status "submitted", not verified
    expect(await opportunityForPartner(p2.id, opp.id)).toBeNull();

    const before = await opportunityForPartner(p1.id, opp.id);
    expect(before?.client).toBeNull();

    const q = await submitQuotation(p1u, opp.id, quotationSchema.parse({ priceKes: "48000", scope: "Weekly clean incl. kitchen degrease", durationDays: "1", staffing: "Team of 4", validUntil: "2099-01-01" }));
    // re-submitting edits rather than duplicating
    const q2 = await submitQuotation(p1u, opp.id, quotationSchema.parse({ priceKes: "45000", scope: "Weekly clean incl. kitchen degrease", durationDays: "1", staffing: "Team of 4", validUntil: "2099-01-01" }));
    expect(q2.id).toBe(q.id);
    expect(q2.priceCents).toBe(4500000);

    await expect(submitQuotation(p2u, opp.id, quotationSchema.parse({ priceKes: "1", scope: "Cheap cheap cheap cheap cheap", durationDays: "1", staffing: "me", validUntil: "2099-01-01" }))).rejects.toThrow(/eligible/);

    const wo = await awardOpportunity(ops, opp.id, q.id);
    const after = await opportunityForPartner(p1.id, opp.id);
    expect(after?.awardedToMe).toBe(true);
    expect(after?.client?.address).toBe("Secret Tower, 9th Floor");
    expect(after?.client?.phone).toBe("+254722123456");

    // work order lifecycle → payout ledger
    await checkIn(p1u, wo.id);
    await expect(submitCompletion(p1u, wo.id)).rejects.toThrow(/after/);
    const db = await getDb();
    await db.insert(schema.completionEvidence).values({ workOrderId: wo.id, kind: "after", attachmentId: "test" });
    await submitCompletion(p1u, wo.id);
    await expect(checkIn(p2u, wo.id)).rejects.toThrow(/not found/);
    // Commission comes from Admin → Settings → Partner commission (%).
    await db.insert(schema.businessSettings).values({ key: "COMMISSION_PERCENT", value: 15 }).onConflictDoUpdate({ target: schema.businessSettings.key, set: { value: 15 } });
    await signOff(ops, wo.id);
    const [payout] = await db.select().from(schema.payouts).where(eq(schema.payouts.workOrderId, wo.id));
    expect(payout.grossCents).toBe(4500000);
    expect(payout.commissionCents).toBe(675000);
    expect(payout.netCents).toBe(3825000);
    expect(payout.status).toBe("pending");
  });
});
