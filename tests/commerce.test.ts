import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { DEMO_PHONES } from "@/server/db/seed";
import {
  acceptBookingPrice, createBooking, createQuoteRequest, handleMpesaCallback, initiatePayment, priceBooking,
  respondToQuote, sendQuote, transitionBooking, DomainError,
} from "@/server/services/commerce";
import { bookingSchema, quoteSchema } from "@/lib/schemas";

async function customer() {
  const db = await getDb();
  const [u] = await db.select().from(schema.users).where(eq(schema.users.phone, DEMO_PHONES.customer));
  return { id: u.id, roles: ["customer"] };
}
const ops = { id: "ops-test", roles: ["operations"] };

const cb = (id: string, ok: boolean, amountKes?: number, receipt = "QAB1234XYZ") => ({
  Body: {
    stkCallback: {
      MerchantRequestID: "m",
      CheckoutRequestID: id,
      ResultCode: ok ? 0 : 1032,
      ResultDesc: ok ? "The service request is processed successfully." : "Request cancelled by user",
      CallbackMetadata: ok ? { Item: [{ Name: "Amount", Value: amountKes }, { Name: "MpesaReceiptNumber", Value: receipt }, { Name: "PhoneNumber", Value: 254700000101 }] } : undefined,
    },
  },
});

describe("bookings → invoice → M-Pesa", () => {
  it("runs the full lifecycle and applies a callback exactly once", async () => {
    const user = await customer();
    const input = bookingSchema.parse({ onsiteConfirmed: "on",
      serviceSlug: "deep-cleaning", area: "Kilimani", address: "Block C, Flat 2, Argwings Kodhek Rd", propertyType: "Apartment",
      bedrooms: "2", bathrooms: "1", frequency: "one_time", date: "2027-01-10", timeWindow: "Any time",
      contactName: "Test Customer", contactPhone: "0700 000 101", contactEmail: "price.test@example.com",
    });
    const b = await createBooking(user, input);
    expect(b.status).toBe("quoted"); // an ordinary job is priced instantly by the pricing rules
    expect(b.priceSource).toBe("instant");
    expect(b.priceCents).toBeGreaterThan(0);
    expect(b.depositCents).toBe(Math.ceil((b.priceCents! * 0.4) / 100) * 100); // standard 40% on the agreed instant price

    await priceBooking(ops, b.id, 650000, 200000);
    const sent = await (await getDb()).select().from(schema.notifications).where(eq(schema.notifications.template, "booking_priced"));
    expect(sent.map((n) => n.channel).sort()).toEqual(["email", "in_app", "sms"]); // the customer hears about the price, not just in-app
    expect(sent.find((n) => n.channel === "email")?.to).toBe("price.test@example.com");
    const inv = await acceptBookingPrice(user, b.id);
    expect(inv.totalCents).toBe(650000);
    expect(inv.number).toMatch(/^AUV-INV-\d{4}-\d{5}$/);

    const p = await initiatePayment(user, inv.id, "+254700000101", "deposit");
    expect(p.amountCents).toBe(200000); // computed server-side from the booking deposit
    expect(p.provider).toBe("mpesa_simulator");

    // wrong amount is rejected, not applied
    const p2Inv = inv.id;
    const r0 = await handleMpesaCallback(cb("ws_unknown", true, 2000));
    expect(r0.outcome).toBe("unmatched");

    const r1 = await handleMpesaCallback(cb(p.checkoutRequestId!, true, 2000));
    expect(r1.outcome).toBe("applied");
    const r2 = await handleMpesaCallback(cb(p.checkoutRequestId!, true, 2000));
    expect(r2.outcome).toBe("duplicate");

    const db = await getDb();
    const [after] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, p2Inv));
    expect(after.paidCents).toBe(200000); // counted once
    expect(after.status).toBe("part_paid");
    const [paid] = await db.select().from(schema.payments).where(eq(schema.payments.id, p.id));
    expect(paid.receiptNumber).toMatch(/^AUV-RCT-\d{4}-\d{5}$/); // receipt numbered once, emailed automatically
    const events = await db.select().from(schema.paymentEvents).where(eq(schema.paymentEvents.checkoutRequestId, p.checkoutRequestId!));
    expect(events.map((e) => e.outcome).sort()).toEqual(["applied", "duplicate"]);
  });

  it("rejects a callback whose amount does not match", async () => {
    const user = await customer();
    const input = bookingSchema.parse({ onsiteConfirmed: "on",
      serviceSlug: "regular-cleaning", area: "Kilimani", address: "House 4, Lenana Road", propertyType: "House",
      frequency: "one_time", date: "2027-02-01", contactName: "Test", contactPhone: "0700000101",
    });
    const b = await createBooking(user, input);
    await priceBooking(ops, b.id, 300000, null);
    const inv = await acceptBookingPrice(user, b.id);
    const p = await initiatePayment(user, inv.id, "+254700000101", "full");
    const r = await handleMpesaCallback(cb(p.checkoutRequestId!, true, 1));
    expect(r.outcome).toBe("rejected");
    const db = await getDb();
    const [i] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, inv.id));
    expect(i.paidCents).toBe(0);
  });

  it("refuses illegal state transitions and quote-only services", async () => {
    const user = await customer();
    expect(bookingSchema.safeParse({ serviceSlug: "x", contactName: "T" }).success).toBe(false);
    const ok = await createBooking(user, bookingSchema.parse({ onsiteConfirmed: "on",
      serviceSlug: "deep-cleaning", area: "Kilimani", address: "Flat 9, Kindaruma Rd", propertyType: "Apartment",
      frequency: "one_time", flexible: "true", contactName: "Tester", contactPhone: "0700000101",
    }));
    await expect(transitionBooking(ops, ok.id, "completed")).rejects.toBeInstanceOf(DomainError);
    await expect(
      createBooking(user, bookingSchema.parse({ onsiteConfirmed: "on",
        serviceSlug: "office-cleaning", area: "Upper Hill", address: "Office Park, 3rd floor", propertyType: "Office",
        frequency: "one_time", flexible: "true", contactName: "Tester", contactPhone: "0700000101",
      })),
    ).rejects.toThrow(/quote/i);
  });

  it("another customer cannot pay or accept someone else's invoice", async () => {
    const user = await customer();
    const b = await createBooking(user, bookingSchema.parse({ onsiteConfirmed: "on",
      serviceSlug: "deep-cleaning", area: "Kilimani", address: "Flat 1, Ring Rd", propertyType: "Apartment",
      frequency: "one_time", flexible: "true", contactName: "Owner", contactPhone: "0700000101",
    }));
    await priceBooking(ops, b.id, 100000, null);
    const intruder = { id: "someone-else", roles: ["customer"] };
    await expect(acceptBookingPrice(intruder, b.id)).rejects.toThrow(/not found/i);
    const inv = await acceptBookingPrice(user, b.id);
    await expect(initiatePayment(intruder, inv.id, "+254711111111", "full")).rejects.toThrow(/not found/i);
  });
});

describe("quotes", () => {
  it("quote → accept → booking + invoice; numbers are sequential", async () => {
    const user = await customer();
    const qr = await createQuoteRequest(user, quoteSchema.parse({
      contactName: "Site Lead", contactPhone: "0700000101", projectType: "Post-construction", area: "Upper Hill",
      siteAddress: "Plot 12, Upper Hill Rd", scope: "Builders clean across four floors including glazing and washrooms.",
      buyerKraPin: "p051234567x",
    }));
    expect(qr.buyerKraPin).toBe("P051234567X");
    const q = await sendQuote(ops, qr.id, { amountCents: 25000000, scope: "Four floors", validUntil: "2099-01-01" });
    expect(q.depositCents).toBe(10000000); // blank deposit → standard 40%
    const inv = await respondToQuote(user, q.id, true);
    expect(inv?.totalCents).toBe(25000000);
    await expect(respondToQuote(user, q.id, true)).rejects.toThrow(/no longer open/);
    const n1 = Number(inv!.number.slice(-5));
    const qr2 = await createQuoteRequest(user, quoteSchema.parse({
      contactName: "Site Lead", contactPhone: "0700000101", projectType: "Office", area: "Westlands",
      siteAddress: "Tower B, Westlands", scope: "Nightly office cleaning for two floors, five days a week.",
    }));
    const q2 = await sendQuote(ops, qr2.id, { amountCents: 100000, scope: "x", validUntil: "2099-01-01" });
    const inv2 = await respondToQuote(user, q2.id, true);
    expect(Number(inv2!.number.slice(-5))).toBe(n1 + 1);
  });
});

describe("live site without M-Pesa keys", () => {
  it("refuses payments instead of falling back to the simulator", async () => {
    const { paymentProvider } = await import("@/server/payments/provider");
    const prev = process.env.VERCEL_ENV;
    process.env.VERCEL_ENV = "production";
    try {
      expect(() => paymentProvider()).toThrow(/temporarily unavailable/);
    } finally {
      if (prev === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = prev;
    }
  });
});
