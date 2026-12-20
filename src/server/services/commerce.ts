import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "../db";
import { audit, recordStatus, type Actor } from "../audit";
import { reference } from "../crypto";
import { notify, notifyUser, notifyAccount } from "../notify";
import { paymentProvider, type StatusResult, PaymentsUnavailable } from "../payments/provider";
import { rateLimit } from "../ratelimit";
import { inBackground, sendInvoiceEmail, sendReceiptEmail } from "../billing-mail";
import { BOOKING_TRANSITIONS, type BookingStatus } from "@/lib/states";
import { findService } from "@/config/services";
import { formatKES } from "@/lib/format";
import { priceJob } from "@/lib/pricing";
import { resolveDeposit, standardDeposit } from "@/lib/deposit";
import { defaultTaxType, taxLine, taxTotals, type TaxType } from "@/lib/etims";
import { getBusiness } from "../business";
import { getPricing } from "../pricing";
import type { bookingSchema, quoteSchema } from "@/lib/schemas";
import type { z } from "zod";

/**
 * Commerce domain: bookings, quotes, invoices, payments (Masterplan §8, §10, §11).
 * Every amount is integer cents and is computed on the server; nothing the
 * browser sends is trusted as a price.
 */

export class DomainError extends Error {
  constructor(message: string, public code = "invalid") {
    super(message);
    this.name = "DomainError";
  }
}

type Owner = { id: string; roles: string[] };

/** Hands a committed job to the automatic scheduler (loaded lazily: dispatch imports scheduling, which imports this file). */
function dispatchLater(bookingId: string) {
  inBackground(`dispatch ${bookingId}`, async () => (await import("./dispatch")).dispatchIfReady(bookingId));
}

/* ───────────── Pricing ───────────── */

/* ───────────── Bookings ───────────── */

export async function createBooking(user: Owner, input: z.output<typeof bookingSchema>) {
  const found = findService(input.serviceSlug);
  if (!found) throw new DomainError("That service is not available.");
  if (found.service.quoteOnly || found.service.regulated) throw new DomainError("This service needs a site assessment. Please request a quote.", "quote_only");
  const db = await getDb();
  // Server-side price from the pricing engine; the browser's live price is only a preview.
  const price = priceJob(await getPricing(), {
    serviceSlug: input.serviceSlug,
    propertyType: input.propertyType,
    bedrooms: input.bedrooms,
    bathrooms: input.bathrooms,
    sizeSqm: input.sizeSqm,
    seats: input.seats,
    condition: input.condition,
    empty: input.empty,
    addons: input.addons,
    area: input.area,
    date: input.flexible ? null : input.date,
  });
  // Flexible dates are priced as weekdays; a weekend slot chosen later is re-priced by staff.
  const instant = !!price && price.review.length === 0;
  const priceCents = price ? price.totalKes * 100 : null;
  // An instant price is agreed straight away, so its standard deposit is too.
  const depositCents = instant && priceCents ? standardDeposit(priceCents, (await getBusiness()).depositPercent()) : null;
  const [b] = await db
    .insert(schema.bookings)
    .values({
      ref: reference("AUV"),
      customerId: user.id,
      serviceSlug: input.serviceSlug,
      status: "submitted",
      area: input.area,
      address: input.address,
      propertyType: input.propertyType,
      bedrooms: input.bedrooms ?? null,
      bathrooms: input.bathrooms ?? null,
      sizeSqm: input.sizeSqm ?? null,
      seats: input.seats ?? null,
      condition: input.condition,
      emptyProperty: input.empty,
      frequency: input.frequency,
      date: input.date ?? null,
      flexible: input.flexible,
      timeWindow: input.timeWindow ?? null,
      addons: input.addons,
      instructions: input.instructions ?? null,
      contactName: input.contactName,
      contactPhone: input.contactPhone,
      contactEmail: input.contactEmail ?? null,
      onsiteConfirmed: input.onsiteConfirmed,
      onsiteName: input.onsiteName || null,
      onsitePhone: input.onsitePhone && input.onsitePhone !== "invalid" ? input.onsitePhone : null,
      priceCents, // instant price, or an estimate until operations confirms it
      depositCents,
      priceBreakdown: price,
      priceSource: price ? (instant ? "instant" : "estimate") : null,
    })
    .returning();
  await recordStatus(user, "booking", b.id, null, "submitted");
  if (instant && priceCents) {
    // Ordinary job: the price shown in the form is confirmed straight away.
    await transitionBooking(user, b.id, "quoted", `Instant price ${formatKES(priceCents)}`);
    b.status = "quoted";
  }
  if (input.frequency !== "one_time") {
    const [plan] = await db
      .insert(schema.recurringPlans)
      .values({ customerId: user.id, serviceSlug: input.serviceSlug, frequency: input.frequency, nextDate: input.date ?? null })
      .returning();
    await db.update(schema.bookings).set({ recurringPlanId: plan.id }).where(eq(schema.bookings.id, b.id));
  }
  await notifyUser(
    { id: user.id, phone: input.contactPhone, email: input.contactEmail },
    "booking_received",
    `Booking ${b.ref} received`,
    instant && priceCents
      ? `Your ${found.service.name.toLowerCase()} booking ${b.ref} is priced at ${formatKES(priceCents)}. Accept it in your account to get your invoice and pay by M-Pesa.`
      : `We have your ${found.service.name.toLowerCase()} request (${b.ref}). We will confirm the price and time before anything is charged.`,
  );
  return b;
}

export async function transitionBooking(actor: Actor, bookingId: string, to: BookingStatus, note?: string) {
  const db = await getDb();
  const [b] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, bookingId));
  if (!b) throw new DomainError("Booking not found.", "not_found");
  const from = b.status as BookingStatus;
  if (!BOOKING_TRANSITIONS[from]?.includes(to)) throw new DomainError(`A booking cannot move from ${from} to ${to}.`, "bad_transition");
  // optimistic concurrency: only move if nobody else moved it first
  const moved = await db
    .update(schema.bookings)
    .set({ status: to, updatedAt: new Date() })
    .where(and(eq(schema.bookings.id, bookingId), eq(schema.bookings.status, from)))
    .returning({ id: schema.bookings.id });
  if (!moved.length) throw new DomainError("This booking was updated by someone else. Refresh and try again.", "conflict");
  await recordStatus(actor, "booking", bookingId, from, to, note);
  return { ...b, status: to };
}

/** Operations confirms the price → booking is "quoted" and waits for the customer to accept. */
export async function priceBooking(actor: Actor, bookingId: string, priceCents: number, typedDeposit: number | null) {
  if (!Number.isInteger(priceCents) || priceCents <= 0) throw new DomainError("Enter a price above zero.");
  const depositCents = resolveDeposit(priceCents, typedDeposit, (await getBusiness()).depositPercent());
  if (depositCents != null && (depositCents < 0 || depositCents > priceCents)) throw new DomainError("The deposit must be between zero and the price.");
  const db = await getDb();
  await db.update(schema.bookings).set({ priceCents, depositCents, priceSource: "staff" }).where(eq(schema.bookings.id, bookingId));
  const b = await transitionBooking(actor, bookingId, "quoted", `Price ${formatKES(priceCents)}`);
  const [cu] = await db.select({ email: schema.users.email, phone: schema.users.phone, notifySms: schema.users.notifySms, notifyEmail: schema.users.notifyEmail }).from(schema.users).where(eq(schema.users.id, b.customerId));
  await notifyUser(
    { id: b.customerId, phone: b.contactPhone ?? cu?.phone, email: b.contactEmail ?? cu?.email, notifySms: cu?.notifySms, notifyEmail: cu?.notifyEmail },
    "booking_priced",
    `Price confirmed for ${b.ref}`,
    `Your price for ${b.ref} is ${formatKES(priceCents)}${depositCents ? `, with a ${formatKES(depositCents)} deposit to secure your date` : ""}.\n\nReview and accept it in your account to confirm the booking.`,
  );
  return b;
}

/** Customer accepts the confirmed price → invoice issued. */
export async function acceptBookingPrice(user: Owner, bookingId: string) {
  const db = await getDb();
  const [b] = await db.select().from(schema.bookings).where(and(eq(schema.bookings.id, bookingId), eq(schema.bookings.customerId, user.id)));
  if (!b) throw new DomainError("Booking not found.", "not_found");
  if (b.status !== "quoted" || b.priceCents == null) throw new DomainError("This booking has no price to accept yet.");
  await transitionBooking(user, b.id, "accepted");
  const svc = findService(b.serviceSlug);
  const invoice = await issueInvoice(user, {
    customerId: user.id,
    bookingId: b.id,
    buyerName: b.contactName,
    lines: [{ description: `${svc?.service.name ?? b.serviceSlug} (${b.ref})`, quantity: 1, unitCents: b.priceCents }],
  });
  // No deposit to wait for: the job goes to the scheduler now. Otherwise it goes when the deposit lands.
  if (!b.depositCents) dispatchLater(b.id);
  return invoice;
}

const CUSTOMER_CANCELLABLE: BookingStatus[] = ["draft", "submitted", "under_review", "quoted", "accepted", "scheduled", "assigned", "rescheduled"];

export async function cancelBooking(user: Owner, bookingId: string, reason?: string) {
  const db = await getDb();
  const [b] = await db.select().from(schema.bookings).where(and(eq(schema.bookings.id, bookingId), eq(schema.bookings.customerId, user.id)));
  if (!b) throw new DomainError("Booking not found.", "not_found");
  if (!CUSTOMER_CANCELLABLE.includes(b.status as BookingStatus))
    throw new DomainError("This booking can no longer be cancelled online. Please contact support.");
  // Fees follow {{CANCELLATION_POLICY}}; refunds are handled by finance, never automatically.
  const moved = await transitionBooking(user, b.id, "cancelled", reason ?? "Cancelled by customer");
  await (await import("./dispatch")).releaseShifts(user, b.id, "Booking cancelled by the customer");
  return moved;
}

export async function requestReschedule(user: Owner, bookingId: string, date: string, timeWindow?: string) {
  const db = await getDb();
  const [b] = await db.select().from(schema.bookings).where(and(eq(schema.bookings.id, bookingId), eq(schema.bookings.customerId, user.id)));
  if (!b) throw new DomainError("Booking not found.", "not_found");
  if (!BOOKING_TRANSITIONS[b.status as BookingStatus]?.includes("rescheduled"))
    throw new DomainError("This booking cannot be rescheduled online. Please contact support.");
  await db.update(schema.bookings).set({ date, timeWindow: timeWindow ?? b.timeWindow }).where(eq(schema.bookings.id, b.id));
  const moved = await transitionBooking(user, b.id, "rescheduled", `Requested ${date}`);
  // The old slot is freed and the job is matched again for the new date.
  await (await import("./dispatch")).releaseShifts(user, b.id, "Customer moved the booking");
  dispatchLater(b.id);
  return moved;
}

/* ───────────── Quotes ───────────── */

export async function createQuoteRequest(user: Owner, input: z.output<typeof quoteSchema>) {
  const db = await getDb();
  const [q] = await db
    .insert(schema.quoteRequests)
    .values({
      ref: reference("AUQ"),
      customerId: user.id,
      organisation: input.organisation ?? null,
      contactName: input.contactName,
      contactPhone: input.contactPhone,
      contactEmail: input.contactEmail ?? null,
      serviceSlug: input.serviceSlug || null,
      projectType: input.projectType,
      area: input.area,
      siteAddress: input.siteAddress,
      scope: input.scope,
      siteSize: input.siteSize ?? null,
      startDate: input.startDate ?? null,
      deadline: input.deadline ?? null,
      accessHours: input.accessHours ?? null,
      budgetCents: input.budgetKes != null ? input.budgetKes * 100 : null,
      requirements: input.requirements,
      buyerKraPin: input.buyerKraPin ?? null,
    })
    .returning();
  await recordStatus(user, "quote_request", q.id, null, "submitted");
  await notifyUser(
    { id: user.id, phone: input.contactPhone, email: input.contactEmail },
    "quote_received",
    `Quote request ${q.ref} received`,
    `Thank you. We have your quote request (${q.ref}). A project lead will review the scope and contact you.`,
  );
  return q;
}

export async function setQuoteRequestStatus(actor: Actor, id: string, to: string, note?: string) {
  const db = await getDb();
  const [q] = await db.select().from(schema.quoteRequests).where(eq(schema.quoteRequests.id, id));
  if (!q) throw new DomainError("Quote request not found.", "not_found");
  await db.update(schema.quoteRequests).set({ status: to, updatedAt: new Date() }).where(eq(schema.quoteRequests.id, id));
  await recordStatus(actor, "quote_request", id, q.status, to, note);
  return { ...q, status: to };
}

export type QuoteLineInput = { description: string; quantity: number; unit?: string | null; unitCents: number };

/** Line amount in cents (quantities may be fractional, e.g. 12.5 m²). */
export const lineCents = (l: { quantity: number; unitCents: number }) => Math.round(l.quantity * l.unitCents);

export async function sendQuote(
  actor: Actor,
  quoteRequestId: string,
  q: {
    /** Itemised quotation. When given, the total is the line subtotal plus VAT. */
    lines?: QuoteLineInput[];
    /** Single-amount quote (no line items), VAT inclusive. */
    amountCents?: number;
    depositCents?: number | null;
    scope: string;
    exclusions?: string;
    validUntil: string;
    paymentTerms?: string | null;
    notes?: string | null;
  },
) {
  const lines = (q.lines ?? []).filter((l) => l.description.trim() && l.quantity > 0 && l.unitCents >= 0);
  if (q.lines && !lines.length) throw new DomainError("Add at least one line with a description, quantity and price.");
  for (const l of lines) {
    if (!Number.isFinite(l.quantity) || l.quantity > 100000 || !Number.isInteger(l.unitCents)) throw new DomainError("Check the quantities and prices.");
  }
  const taxType = defaultTaxType((await getBusiness()).vatRegistered());
  const subtotal = lines.length ? lines.reduce((s, l) => s + lineCents(l), 0) : null;
  // VAT worked out line by line, exactly as the invoice will (so the invoice always matches the quotation).
  const vat = subtotal !== null ? quoteInvoiceLines(lines).reduce((t, l) => t + taxLine(l, taxType, false).taxCents, 0) : 0;
  const amountCents = subtotal !== null ? subtotal + vat : q.amountCents ?? 0;
  if (!Number.isInteger(amountCents) || amountCents <= 0) throw new DomainError("Enter a quote amount above zero.");
  // A single-amount quote includes VAT: record the VAT inside it.
  const vatCents = subtotal !== null ? vat : taxLine({ description: "", quantity: 1, unitCents: amountCents }, taxType, true).taxCents;
  if (q.depositCents && (q.depositCents < 0 || q.depositCents > amountCents)) throw new DomainError("The deposit cannot be more than the total.");
  const depositCents = resolveDeposit(amountCents, q.depositCents, (await getBusiness()).depositPercent());
  const db = await getDb();
  const [qr] = await db.select().from(schema.quoteRequests).where(eq(schema.quoteRequests.id, quoteRequestId));
  if (!qr) throw new DomainError("Quote request not found.", "not_found");
  if (["accepted", "cancelled"].includes(qr.status)) throw new DomainError("This request is already closed.");
  // supersede any earlier open quote
  await db.update(schema.quotes).set({ status: "expired" }).where(and(eq(schema.quotes.quoteRequestId, qr.id), eq(schema.quotes.status, "sent")));
  const year = new Date().getFullYear();
  const number = `AUV-QUO-${year}-${String(await nextNumber(`quote-${year}`)).padStart(5, "0")}`;
  const [quote] = await db
    .insert(schema.quotes)
    .values({
      quoteRequestId: qr.id,
      number,
      amountCents,
      subtotalCents: subtotal,
      vatCents,
      depositCents,
      scope: q.scope,
      exclusions: q.exclusions ?? null,
      paymentTerms: q.paymentTerms ?? null,
      notes: q.notes ?? null,
      validUntil: q.validUntil,
      createdBy: actor?.id ?? null,
    })
    .returning();
  if (lines.length) {
    await db.insert(schema.quoteLines).values(lines.map((l, i) => ({ quoteId: quote.id, position: i, description: l.description.trim(), quantity: l.quantity, unit: l.unit?.trim() || null, unitCents: l.unitCents })));
  }
  await setQuoteRequestStatus(actor, qr.id, "quoted", `Quote ${number}: ${formatKES(amountCents)}`);
  await notifyUser(
    { id: qr.customerId, phone: qr.contactPhone, email: qr.contactEmail },
    "quote_sent",
    `Your AUVIRA quotation ${number}`,
    `Your quotation ${number} for ${qr.ref} is ready: ${formatKES(amountCents)}${depositCents ? ` (deposit ${formatKES(depositCents)} on acceptance)` : ""}, valid until ${q.validUntil}. View and download it in your account.`,
  );
  return quote;
}

export async function respondToQuote(user: Owner, quoteId: string, accept: boolean) {
  const db = await getDb();
  const [row] = await db
    .select({ quote: schema.quotes, qr: schema.quoteRequests })
    .from(schema.quotes)
    .innerJoin(schema.quoteRequests, eq(schema.quoteRequests.id, schema.quotes.quoteRequestId))
    .where(and(eq(schema.quotes.id, quoteId), eq(schema.quoteRequests.customerId, user.id)));
  if (!row) throw new DomainError("Quote not found.", "not_found");
  const { quote, qr } = row;
  if (quote.status !== "sent") throw new DomainError("This quote is no longer open.");
  if (quote.validUntil < new Date().toISOString().slice(0, 10)) {
    await db.update(schema.quotes).set({ status: "expired" }).where(eq(schema.quotes.id, quote.id));
    throw new DomainError("This quote has expired. Ask us to refresh it.");
  }
  const moved = await db
    .update(schema.quotes)
    .set({ status: accept ? "accepted" : "declined" })
    .where(and(eq(schema.quotes.id, quote.id), eq(schema.quotes.status, "sent")))
    .returning({ id: schema.quotes.id });
  if (!moved.length) throw new DomainError("This quote was already answered.", "conflict");
  await setQuoteRequestStatus(user, qr.id, accept ? "accepted" : "declined");
  if (!accept) return null;

  // Accepted: create the job record + invoice.
  const [b] = await db
    .insert(schema.bookings)
    .values({
      ref: reference("AUV"),
      customerId: user.id,
      serviceSlug: qr.serviceSlug ?? "project",
      status: "accepted",
      area: qr.area,
      address: qr.siteAddress,
      propertyType: qr.projectType,
      date: qr.startDate,
      contactName: qr.contactName,
      contactPhone: qr.contactPhone,
      contactEmail: qr.contactEmail,
      instructions: qr.accessHours ? `Access: ${qr.accessHours}` : null,
      priceCents: quote.amountCents,
      depositCents: quote.depositCents,
      quoteRequestId: qr.id,
    })
    .returning();
  await recordStatus(user, "booking", b.id, null, "accepted", `From quote ${qr.ref}`);
  const invoice = await issueInvoice(user, {
    customerId: user.id,
    bookingId: b.id,
    quoteRequestId: qr.id,
    buyerName: qr.organisation ?? qr.contactName,
    buyerKraPin: qr.buyerKraPin,
    ...(await invoiceLinesForQuote(quote)),
  });
  if (!quote.depositCents) dispatchLater(b.id);
  return invoice;
}

/** Whole-number invoice lines for quotation lines: fractional quantities become one line at their amount. */
function quoteInvoiceLines(lines: { description: string; quantity: number; unit?: string | null; unitCents: number }[]) {
  return lines.map((l) =>
    Number.isInteger(l.quantity)
      ? { description: l.unit ? `${l.description} (${l.unit})` : l.description, quantity: l.quantity, unitCents: l.unitCents }
      : { description: `${l.description} (${l.quantity}${l.unit ? ` ${l.unit}` : ""})`, quantity: 1, unitCents: lineCents(l) },
  );
}

/** Invoice lines mirror the quotation: itemised quotes add VAT on top, a single amount already includes it. */
async function invoiceLinesForQuote(quote: typeof schema.quotes.$inferSelect) {
  const db = await getDb();
  const lines = await db.select().from(schema.quoteLines).where(eq(schema.quoteLines.quoteId, quote.id)).orderBy(schema.quoteLines.position);
  const ref = quote.number ? ` (quotation ${quote.number})` : "";
  if (!lines.length) return { lines: [{ description: `${quote.scope.slice(0, 120)}${ref}`, quantity: 1, unitCents: quote.amountCents }], taxInclusive: true };
  return { lines: quoteInvoiceLines(lines), taxInclusive: false };
}

/* ───────────── Invoices ───────────── */

/** Gap-free sequential numbers via an atomic counter (one row per series). */
export async function nextNumber(series: string): Promise<number> {
  const db = await getDb();
  const [r] = await db
    .insert(schema.counters)
    .values({ key: series, value: 1 })
    .onConflictDoUpdate({ target: schema.counters.key, set: { value: sql`${schema.counters.value} + 1` } })
    .returning({ value: schema.counters.value });
  return r.value;
}

/** VAT rate for previews (0.16 when VAT-registered). Invoices use the eTIMS tax engine. */
export async function vatRate() {
  return (await getBusiness()).vatRegistered() ? 0.16 : 0;
}

/**
 * Issues an invoice with KRA eTIMS tax worked out per line. `taxInclusive`:
 * the line prices already include VAT (booking and contract prices, single-amount
 * quotes); itemised quotations add VAT on top. Non-VAT-registered sellers issue
 * band D (Non-VAT) lines with no tax.
 */
export async function issueInvoice(
  actor: Actor,
  inv: {
    customerId: string; bookingId?: string; quoteRequestId?: string; buyerName: string; buyerKraPin?: string | null;
    lines: { description: string; quantity: number; unitCents: number }[];
    taxInclusive?: boolean;
  },
) {
  const db = await getDb();
  const vatRegistered = (await getBusiness()).vatRegistered();
  const taxType: TaxType = defaultTaxType(vatRegistered);
  const inclusive = inv.taxInclusive ?? true;
  const taxed = inv.lines.map((l) => taxLine(l, taxType, inclusive));
  const t = taxTotals(taxed);
  const year = new Date().getFullYear();
  const n = await nextNumber(`invoice-${year}`);
  const [invoice] = await db
    .insert(schema.invoices)
    .values({
      number: `AUV-INV-${year}-${String(n).padStart(5, "0")}`,
      bookingId: inv.bookingId ?? null,
      quoteRequestId: inv.quoteRequestId ?? null,
      customerId: inv.customerId,
      buyerName: inv.buyerName,
      buyerKraPin: inv.buyerKraPin?.trim().toUpperCase() || null,
      subtotalCents: t.net,
      vatCents: t.tax,
      totalCents: t.total,
      taxInclusive: inclusive,
      vatRegistered,
      etimsStatus: "pending",
    })
    .returning();
  await db.insert(schema.invoiceLines).values(
    taxed.map((l) => ({
      invoiceId: invoice.id,
      description: l.description,
      quantity: l.quantity,
      unitCents: l.unitCents,
      vatRate: TAX_RATE(l.taxType),
      taxType: l.taxType,
      itemCode: null, // set to the KRA item code when the invoice is sent to eTIMS
      grossUnitCents: l.grossUnitCents,
      grossCents: l.grossCents,
      taxCents: l.taxCents,
    })),
  );
  await audit(actor, "create", "invoice", invoice.id, { number: invoice.number, total: invoice.totalCents, tax: t.tax, taxType });
  // Automatic: sent to KRA eTIMS (when connected), then emailed to the customer with the PDF.
  inBackground(`invoice ${invoice.number}`, async () => {
    await (await import("./etims")).submitInvoice(invoice.id).catch((e) => console.error("[etims]", invoice.number, e));
    await sendInvoiceEmail(invoice.id);
  });
  return invoice;
}

const TAX_RATE = (t: TaxType) => ({ A: 0, B: 0.16, C: 0, D: 0, E: 0.08 })[t];

/** Amount due for a payment purpose, computed only on the server. */
export async function amountDue(invoiceId: string, purpose: "full" | "deposit" | "balance") {
  const db = await getDb();
  const [inv] = await db.select().from(schema.invoices).where(eq(schema.invoices.id, invoiceId));
  if (!inv) throw new DomainError("Invoice not found.", "not_found");
  if (inv.kind !== "invoice") throw new DomainError("A credit note is not paid.");
  const outstanding = inv.totalCents - inv.paidCents;
  if (purpose === "deposit") {
    const [b] = inv.bookingId ? await db.select().from(schema.bookings).where(eq(schema.bookings.id, inv.bookingId)) : [];
    if (!b?.depositCents) throw new DomainError("No deposit is set for this invoice.");
    return { inv, cents: Math.min(b.depositCents, outstanding) };
  }
  return { inv, cents: outstanding };
}

/* ───────────── Payments ───────────── */

export async function initiatePayment(user: Owner, invoiceId: string, phone: string, purpose: "full" | "deposit" | "balance") {
  const rl = await rateLimit(`pay:${user.id}`, 5, 10 * 60);
  if (!rl.ok) throw new DomainError("Too many payment attempts. Please wait a few minutes.", "rate_limited");
  const db = await getDb();
  const { inv, cents } = await amountDue(invoiceId, purpose);
  if (inv.customerId !== user.id) throw new DomainError("Invoice not found.", "not_found");
  if (inv.status === "void") throw new DomainError("This invoice has been cancelled.");
  if (cents <= 0) throw new DomainError("This invoice is already paid.");
  const [open] = await db
    .select()
    .from(schema.payments)
    .where(and(eq(schema.payments.invoiceId, inv.id), eq(schema.payments.status, "pending")));
  if (open && Date.now() - open.createdAt.getTime() < 2 * 60e3)
    throw new DomainError("A payment request is already waiting on your phone. Approve it, or try again in two minutes.", "pending");

  let provider: ReturnType<typeof paymentProvider>;
  try {
    provider = paymentProvider();
  } catch (e) {
    if (e instanceof PaymentsUnavailable) throw new DomainError(e.message);
    throw e;
  }
  const r = await provider.initiate({ amountKes: cents / 100, phone, accountRef: inv.number.replace(/-/g, "").slice(-12), description: "AUVIRA" });
  if (!r.ok) {
    await audit(user, "payment_initiate_failed", "invoice", inv.id, { error: r.error });
    throw new DomainError("M-Pesa could not start the payment. Check the number and try again.", "provider");
  }
  const [p] = await db
    .insert(schema.payments)
    .values({
      invoiceId: inv.id,
      customerId: user.id,
      provider: provider.name,
      purpose,
      amountCents: cents,
      phone,
      checkoutRequestId: r.checkoutRequestId,
      merchantRequestId: r.merchantRequestId,
    })
    .returning();
  await recordStatus(user, "payment", p.id, null, "pending");
  return p;
}

type CallbackItem = { Name: string; Value?: string | number };
export type StkCallback = {
  Body?: { stkCallback?: { MerchantRequestID?: string; CheckoutRequestID?: string; ResultCode?: number | string; ResultDesc?: string; CallbackMetadata?: { Item?: CallbackItem[] } } };
};

/**
 * Daraja STK callback. Never trusted blindly:
 *  - must match a payment we created (CheckoutRequestID),
 *  - the paid amount must equal the amount we requested,
 *  - applying it is idempotent (conditional update from `pending`),
 *  - every delivery is logged raw in payment_events.
 */
export async function handleMpesaCallback(payload: StkCallback, provider = "mpesa_daraja") {
  const cb = payload?.Body?.stkCallback;
  const id = cb?.CheckoutRequestID;
  const db = await getDb();
  const log = (outcome: string) =>
    db.insert(schema.paymentEvents).values({ provider, checkoutRequestId: id ?? null, kind: "callback", raw: payload as object, outcome });
  if (!cb || !id) {
    await log("rejected");
    return { outcome: "rejected" as const };
  }
  const items = Object.fromEntries((cb.CallbackMetadata?.Item ?? []).map((i) => [i.Name, i.Value]));
  const success = String(cb.ResultCode) === "0";
  return applyResult(
    id,
    success ? { state: "paid", receipt: String(items.MpesaReceiptNumber ?? ""), raw: payload } : { state: "failed", reason: cb.ResultDesc, raw: payload },
    success ? Math.round(Number(items.Amount) * 100) : null,
    log,
  );
}

/** Fallback when a callback is late: ask the provider for the status. */
export async function reconcilePayment(paymentId: string) {
  const db = await getDb();
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
  if (!p || p.status !== "pending" || !p.checkoutRequestId) return p ?? null;
  const st = await paymentProvider().queryStatus(p.checkoutRequestId);
  if (st.state === "pending") return p;
  await applyResult(p.checkoutRequestId, st, st.state === "paid" ? p.amountCents : null, (outcome) =>
    db.insert(schema.paymentEvents).values({ provider: p.provider, checkoutRequestId: p.checkoutRequestId, kind: "status_query", raw: st.raw as object, outcome }),
  );
  const [fresh] = await db.select().from(schema.payments).where(eq(schema.payments.id, paymentId));
  return fresh;
}

async function applyResult(checkoutRequestId: string, st: StatusResult, paidCents: number | null, log: (outcome: string) => Promise<unknown>) {
  const db = await getDb();
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.checkoutRequestId, checkoutRequestId));
  if (!p) {
    await log("unmatched");
    return { outcome: "unmatched" as const };
  }
  if (p.status !== "pending") {
    await log("duplicate");
    return { outcome: "duplicate" as const, payment: p };
  }
  if (st.state === "paid" && paidCents !== p.amountCents) {
    await log("rejected");
    await audit(null, "payment_amount_mismatch", "payment", p.id, { expected: p.amountCents, got: paidCents });
    await db.update(schema.payments).set({ status: "failed", failureReason: "Amount mismatch: held for finance review" }).where(and(eq(schema.payments.id, p.id), eq(schema.payments.status, "pending")));
    return { outcome: "rejected" as const };
  }
  const to = st.state === "paid" ? "paid" : "failed";
  const moved = await db
    .update(schema.payments)
    .set({ status: to, receipt: st.receipt || null, failureReason: st.reason ?? null, confirmedAt: new Date() })
    .where(and(eq(schema.payments.id, p.id), eq(schema.payments.status, "pending")))
    .returning({ id: schema.payments.id });
  if (!moved.length) {
    await log("duplicate");
    return { outcome: "duplicate" as const, payment: p };
  }
  await log("applied");
  await recordStatus(null, "payment", p.id, "pending", to, st.receipt ? `Receipt ${st.receipt}` : st.reason);

  if (to === "paid") {
    const [inv] = await db
      .update(schema.invoices)
      .set({
        paidCents: sql`${schema.invoices.paidCents} + ${p.amountCents}`,
        status: sql`case when ${schema.invoices.paidCents} + ${p.amountCents} >= ${schema.invoices.totalCents} then 'paid' else 'part_paid' end`,
      })
      .where(eq(schema.invoices.id, p.invoiceId))
      .returning();
    // Our own receipt number, then the receipt goes out by email automatically.
    const year = new Date().getFullYear();
    const receiptNumber = `AUV-RCT-${year}-${String(await nextNumber(`receipt-${year}`)).padStart(5, "0")}`;
    await db.update(schema.payments).set({ receiptNumber }).where(eq(schema.payments.id, p.id));
    await notify({
      userId: p.customerId,
      channel: "in_app",
      template: "payment_received",
      subject: "Payment received",
      body: `We received ${formatKES(p.amountCents)} for invoice ${inv.number}${st.receipt ? ` (M-Pesa ${st.receipt})` : ""}. Receipt ${receiptNumber} is on its way to your email. Thank you.`,
    });
    inBackground(`receipt ${receiptNumber}`, () => sendReceiptEmail(p.id));
    // Deposit (or more) paid: the job is committed, so find it a cleaner.
    if (inv.bookingId) dispatchLater(inv.bookingId);
  } else {
    await notifyAccount(p.customerId, "payment_failed", "Payment not completed", `Your M-Pesa payment was not completed${st.reason ? `: ${st.reason}` : ""}. You can try again from your account.`);
  }
  return { outcome: "applied" as const };
}
