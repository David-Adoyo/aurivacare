import "server-only";
import { and, eq, gte, inArray, lt, lte, ne } from "drizzle-orm";
import { getDb, schema } from "../db";
import { audit, recordStatus, type Actor } from "../audit";
import { notify, notifyUser } from "../notify";
import { emailBase } from "../notify/email";
import { getBusiness } from "../business";
import { findService } from "@/config/services";
import { formatDate, formatKES, humanise, todayNairobi } from "@/lib/format";
import { BOOKING_TRANSITIONS, type BookingStatus } from "@/lib/states";

/**
 * The job after it is assigned: the booking follows the cleaners' clock-ins,
 * and the customer gets the right message at the right time (visit reminder,
 * balance request, deposit nudge, review request). Every message is recorded
 * in job_messages, so a retry or a second daily run never sends it twice.
 */

type Booking = typeof schema.bookings.$inferSelect;

/** True the first time a key is claimed; false if that message already went out. */
async function once(key: string, bookingId: string | null, kind: string): Promise<boolean> {
  const db = await getDb();
  const r = await db.insert(schema.jobMessages).values({ key, bookingId, kind }).onConflictDoNothing().returning({ key: schema.jobMessages.key });
  return r.length > 0;
}

const serviceName = (b: Booking) => findService(b.serviceSlug)?.service.name ?? humanise(b.serviceSlug);
const customerOf = (b: Booking) => ({ id: b.customerId, phone: b.contactPhone, email: b.contactEmail });
const firstName = (n: string | null | undefined) => n?.trim().split(/\s+/)[0] ?? null;
const andList = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0] ?? "");

/** Moves a booking forward one allowed step at a time, only from the status we read. */
async function advance(actor: Actor, b: Booking, path: BookingStatus[], note: string) {
  const db = await getDb();
  let cur = b.status as BookingStatus;
  for (const to of path) {
    if (cur === to) continue;
    if (!BOOKING_TRANSITIONS[cur]?.includes(to)) continue;
    const moved = await db.update(schema.bookings).set({ status: to, updatedAt: new Date() }).where(and(eq(schema.bookings.id, b.id), eq(schema.bookings.status, cur))).returning({ id: schema.bookings.id });
    if (!moved.length) return cur;
    await recordStatus(actor, "booking", b.id, cur, to, note);
    cur = to;
  }
  return cur;
}

/**
 * Called whenever a shift on a booking changes (clock in/out, hours recorded,
 * no-show). First clock-in → in progress; every cleaner finished → completed.
 */
export async function syncBookingFromShifts(actor: Actor, bookingId: string | null) {
  if (!bookingId) return;
  try {
    const db = await getDb();
    const [b] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, bookingId));
    if (!b || ["completed", "reviewed", "cancelled", "refunded", "disputed"].includes(b.status)) return;
    const shifts = await db.select().from(schema.shifts).where(and(eq(schema.shifts.bookingId, b.id), ne(schema.shifts.status, "cancelled")));
    if (!shifts.length) return;
    const started = shifts.some((s) => s.status === "in_progress" || s.status === "completed");
    const done = shifts.every((s) => s.status === "completed" || s.status === "no_show") && shifts.some((s) => s.status === "completed");
    if (!started) return;
    const path: BookingStatus[] = done ? ["assigned", "in_progress", "completed"] : ["assigned", "in_progress"];
    const now = await advance(actor, b, path, done ? "All cleaners finished" : "Cleaners on site");
    if (now === "completed") await onBookingCompleted(b.id);
  } catch (e) {
    console.error("[jobflow] sync", bookingId, e);
  }
}

async function openInvoice(bookingId: string) {
  const db = await getDb();
  const invs = await db.select().from(schema.invoices).where(and(eq(schema.invoices.bookingId, bookingId), eq(schema.invoices.kind, "invoice"), ne(schema.invoices.status, "void")));
  const inv = invs.find((i) => i.totalCents > i.paidCents);
  return inv ? { inv, due: inv.totalCents - inv.paidCents } : null;
}

/** After a job: ask for any balance still owed, and for a review. */
export async function onBookingCompleted(bookingId: string) {
  const db = await getDb();
  const [b] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, bookingId));
  if (!b) return;
  const base = emailBase();
  const open = await openInvoice(b.id);
  if (open && (await once(`balance-final:${b.id}`, b.id, "balance_final"))) {
    await notifyUser(
      customerOf(b),
      "payment_balance_due",
      `Balance for ${b.ref}: ${formatKES(open.due)}`,
      `Thank you for choosing AUVIRA. Your ${serviceName(b).toLowerCase()} (${b.ref}) is complete.\n\nThe balance of ${formatKES(open.due)} on invoice ${open.inv.number} is now due${b.quoteRequestId ? " within 7 days" : ""}. Pay by M-Pesa in a few taps: ${base}/account/invoices/${open.inv.id}`,
    );
  }
  await requestReview(b);
}

async function requestReview(b: Booking) {
  const db = await getDb();
  const [r] = await db.select({ id: schema.reviews.id }).from(schema.reviews).where(eq(schema.reviews.bookingId, b.id));
  if (r || !(await once(`review:${b.id}`, b.id, "review_request"))) return;
  const shifts = await db
    .select({ name: schema.users.name })
    .from(schema.shifts)
    .innerJoin(schema.employees, eq(schema.employees.id, schema.shifts.employeeId))
    .innerJoin(schema.users, eq(schema.users.id, schema.employees.userId))
    .where(and(eq(schema.shifts.bookingId, b.id), eq(schema.shifts.status, "completed")));
  const names = [...new Set(shifts.map((s) => firstName(s.name)).filter((n): n is string => !!n))];
  await notifyUser(
    customerOf(b),
    "booking_review_request",
    "How did we do?",
    `${names.length ? `${andList(names)} just finished your ${serviceName(b).toLowerCase()}.` : `Your ${serviceName(b).toLowerCase()} is done.`} How did it go?\n\nRate the clean in under a minute: ${emailBase()}/account/bookings/${b.id}\n\nYour honest feedback helps the team and helps other Nairobi families choose with confidence. If anything was not right, tell us there and we will put it right.`,
  );
}

/* ───────────── Daily run (Vercel Cron, 09:00 Nairobi) ───────────── */

export type DailyReport = { visitReminders: number; cleanerReminders: number; balanceRequests: number; depositNudges: number; priceReminders: number; quoteReminders: number; expiredQuotes: number; reviewRequests: number; etimsSigned: number; etimsFailed: number };

export async function runDaily(): Promise<DailyReport> {
  const out: DailyReport = { visitReminders: 0, cleanerReminders: 0, balanceRequests: 0, depositNudges: 0, priceReminders: 0, quoteReminders: 0, expiredQuotes: 0, reviewRequests: 0, etimsSigned: 0, etimsFailed: 0 };
  const steps: [string, () => Promise<void>][] = [
    ["visits", async () => { const r = await visitReminders(); out.visitReminders = r.customers; out.cleanerReminders = r.cleaners; }],
    ["balances", async () => { out.balanceRequests = await balanceRequests(); }],
    ["deposits", async () => { out.depositNudges = await depositNudges(); }],
    ["prices", async () => { out.priceReminders = await priceReminders(); }],
    ["quote-reminders", async () => { out.quoteReminders = await quoteReminders(); }],
    ["quotes", async () => { out.expiredQuotes = await expiredQuotes(); }],
    ["reviews", async () => { out.reviewRequests = await reviewCatchUp(); }],
    ["etims", async () => { const r = await (await import("./etims")).retryPending(); out.etimsSigned = r.submitted; out.etimsFailed = r.failed; }],
  ];
  // One failing step never stops the others.
  for (const [name, fn] of steps) await fn().catch((e) => console.error(`[jobflow] daily ${name}`, e));
  await audit(null, "daily_job_messages", "system", null, out);
  return out;
}

/** The day before: the customer knows who is coming and what to have ready; the cleaners get the address. */
async function visitReminders() {
  const db = await getDb();
  const tomorrow = todayNairobi(1);
  const bookings = await db.select().from(schema.bookings).where(and(eq(schema.bookings.date, tomorrow), inArray(schema.bookings.status, ["scheduled", "assigned"])));
  let customers = 0, cleaners = 0;
  for (const b of bookings) {
    const crew = await db
      .select({ s: schema.shifts, u: schema.users })
      .from(schema.shifts)
      .innerJoin(schema.employees, eq(schema.employees.id, schema.shifts.employeeId))
      .innerJoin(schema.users, eq(schema.users.id, schema.employees.userId))
      .where(and(eq(schema.shifts.bookingId, b.id), eq(schema.shifts.status, "scheduled")));
    const start = crew.map((c) => c.s.start).sort()[0];
    const when = `tomorrow, ${formatDate(tomorrow)}${start ? `, from ${start}` : b.timeWindow ? `, ${b.timeWindow}` : ""}`;
    if (await once(`visit:${b.id}:${tomorrow}`, b.id, "visit_reminder")) {
      const names = [...new Set(crew.map((c) => firstName(c.u.name)).filter((n): n is string => !!n))];
      const open = await openInvoice(b.id);
      await notifyUser(
        customerOf(b),
        "booking_reminder",
        `See you tomorrow: ${serviceName(b)}`,
        `A reminder that your ${serviceName(b).toLowerCase()} (${b.ref}) is ${when}${names.length ? `. ${andList(names)} ${names.length > 1 ? "are" : "is"} coming` : ""}.\n\nTo help the team get started on time:\n• Make sure ${b.onsiteName ? `${b.onsiteName} is` : "someone is"} there to let them in, or leave access instructions in your booking.\n• Put away valuables and anything fragile.\n• Keep pets in a safe room.\n${open && !b.quoteRequestId ? `\nThe balance of ${formatKES(open.due)} is still open: ${emailBase()}/account/invoices/${open.inv.id}\n` : ""}\nNeed to change something? Reply to this message or visit your account.`,
      );
      customers++;
    }
    for (const { s, u } of crew) {
      if (!(await once(`shift:${s.id}`, b.id, "cleaner_reminder"))) continue;
      await notifyUser(
        { id: u.id, email: u.email, phone: u.phone, notifyEmail: u.notifyEmail, notifySms: u.notifySms },
        "shift_reminder",
        `Tomorrow: ${serviceName(b)} in ${b.area}, ${s.start}`,
        `Reminder: tomorrow, ${formatDate(s.date)}, ${s.start}–${s.end}.\n\n${serviceName(b)} (${b.ref}) in ${b.area}.\nAddress: ${b.address}${b.onsiteName ? `\nOn site: ${b.onsiteName}${b.onsitePhone ? `, ${b.onsitePhone}` : ""}` : ""}${b.instructions ? `\nInstructions: ${b.instructions}` : ""}\n\nClock in from your shifts page when you arrive.`,
      );
      cleaners++;
    }
  }
  return { customers, cleaners };
}

/** Standard bookings: the balance is due before the visit, so it is requested two days ahead. */
async function balanceRequests() {
  const db = await getDb();
  const bookings = await db
    .select()
    .from(schema.bookings)
    .where(and(gte(schema.bookings.date, todayNairobi(1)), lte(schema.bookings.date, todayNairobi(2)), inArray(schema.bookings.status, ["accepted", "scheduled", "assigned", "rescheduled"])));
  let n = 0;
  for (const b of bookings) {
    if (b.quoteRequestId || b.contractId) continue; // projects pay after completion; contracts are billed monthly
    const open = await openInvoice(b.id);
    if (!open || !(await once(`balance:${b.id}:${b.date}`, b.id, "balance_request"))) continue;
    await notifyUser(
      customerOf(b),
      "payment_balance_due",
      `Balance due for ${b.ref}: ${formatKES(open.due)}`,
      `Your ${serviceName(b).toLowerCase()} is on ${formatDate(b.date!)}. The balance of ${formatKES(open.due)} on invoice ${open.inv.number} is due before the visit.\n\nPay by M-Pesa: ${emailBase()}/account/invoices/${open.inv.id}`,
    );
    n++;
  }
  return n;
}

/** Accepted but the deposit has not come in after a day: one friendly nudge. */
async function depositNudges() {
  const db = await getDb();
  const dayAgo = new Date(Date.now() - 24 * 3600e3);
  const rows = await db
    .select({ b: schema.bookings, inv: schema.invoices })
    .from(schema.bookings)
    .innerJoin(schema.invoices, eq(schema.invoices.bookingId, schema.bookings.id))
    .where(and(eq(schema.bookings.status, "accepted"), eq(schema.invoices.kind, "invoice"), ne(schema.invoices.status, "void"), lt(schema.invoices.issuedAt, dayAgo)));
  let n = 0;
  for (const { b, inv } of rows) {
    if (!b.depositCents || inv.paidCents >= b.depositCents) continue;
    if (b.date && b.date < todayNairobi()) continue;
    if (!(await once(`deposit:${b.id}`, b.id, "deposit_nudge"))) continue;
    await notifyUser(
      customerOf(b),
      "payment_deposit_reminder",
      `Secure your date: ${formatKES(b.depositCents - inv.paidCents)} deposit`,
      `Your ${serviceName(b).toLowerCase()} (${b.ref})${b.date ? ` on ${formatDate(b.date)}` : ""} is accepted, but the date is not held until the deposit is paid. As soon as it is, we assign your cleaner.\n\nPay the ${formatKES(b.depositCents - inv.paidCents)} deposit by M-Pesa: ${emailBase()}/account/invoices/${inv.id}`,
    );
    n++;
  }
  return n;
}

/** WhatsApp line for reminders: a pre-filled chat when the number is set, otherwise nothing. */
async function whatsappLine(text: string) {
  const href = (await getBusiness()).whatsappHref(text);
  return href.startsWith("https://wa.me/") ? `\n\nQuestions first? Chat with us on WhatsApp: ${href}` : "\n\nQuestions first? Just reply to this message.";
}

/**
 * Booking prices left unaccepted: a nudge after one day and a last one after three.
 * Keys include the price, so a re-priced booking starts again. Visits already past are skipped.
 */
async function priceReminders() {
  const db = await getDb();
  const now = Date.now();
  const rows = await db.select().from(schema.bookings).where(and(eq(schema.bookings.status, "quoted"), eq(schema.bookings.isDemo, false), lt(schema.bookings.updatedAt, new Date(now - 24 * 3600e3))));
  let n = 0;
  for (const b of rows) {
    if (b.priceCents == null || (b.date && b.date < todayNairobi())) continue;
    const age = now - b.updatedAt.getTime();
    const last = age >= 72 * 3600e3;
    if (!(await once(`price-${last ? 2 : 1}:${b.id}:${b.priceCents}`, b.id, last ? "price_reminder_last" : "price_reminder"))) continue;
    if (last) await once(`price-1:${b.id}:${b.priceCents}`, b.id, "price_reminder"); // never send the first after the last
    const link = `${emailBase()}/account/bookings/${b.id}`;
    const deposit = b.depositCents ? ` A ${formatKES(b.depositCents)} deposit secures your date.` : "";
    const when = b.date ? ` on ${formatDate(b.date)}` : "";
    await notifyUser(
      customerOf(b),
      last ? "booking_price_reminder_last" : "booking_price_reminder",
      last ? `Last reminder: your ${serviceName(b).toLowerCase()} price` : `Your price for ${b.ref} is waiting`,
      (last
        ? `We are still holding your price of ${formatKES(b.priceCents)} for your ${serviceName(b).toLowerCase()} (${b.ref})${when}, but we can only keep the date open a little longer.${deposit}\n\nAccept it here: ${link}`
        : `Your ${serviceName(b).toLowerCase()} (${b.ref})${when} is priced at ${formatKES(b.priceCents)}.${deposit} Accept it to get your invoice and pay by M-Pesa.\n\nAccept your price: ${link}`) +
        (await whatsappLine(`Hello AUVIRA, I have a question about the price for booking ${b.ref}.`)),
    );
    n++;
  }
  return n;
}

/** Project quotations left unanswered for two days: one reminder while they are still valid. */
async function quoteReminders() {
  const db = await getDb();
  const rows = await db
    .select({ q: schema.quotes, qr: schema.quoteRequests })
    .from(schema.quotes)
    .innerJoin(schema.quoteRequests, eq(schema.quoteRequests.id, schema.quotes.quoteRequestId))
    .where(and(eq(schema.quotes.status, "sent"), gte(schema.quotes.validUntil, todayNairobi()), lt(schema.quotes.createdAt, new Date(Date.now() - 48 * 3600e3))));
  let n = 0;
  for (const { q, qr } of rows) {
    if (!(await once(`quote-reminder:${q.id}`, null, "quote_reminder"))) continue;
    const ref = q.number ?? qr.ref;
    await notifyUser(
      { id: qr.customerId, phone: qr.contactPhone, email: qr.contactEmail },
      "quote_reminder",
      `Your quotation ${ref} is valid until ${formatDate(q.validUntil)}`,
      `A reminder that your quotation ${ref} for ${formatKES(q.amountCents)} is valid until ${formatDate(q.validUntil)}. Accept it to book your dates, or tell us what to change.\n\nView your quotation: ${emailBase()}/account/quotes/${qr.id}` +
        (await whatsappLine(`Hello AUVIRA, I have a question about quotation ${ref}.`)),
    );
    n++;
  }
  return n;
}

/** Quotes that ran out unanswered are closed, and the customer is offered a fresh one. */
async function expiredQuotes() {
  const db = await getDb();
  const today = todayNairobi();
  const rows = await db
    .select({ q: schema.quotes, qr: schema.quoteRequests })
    .from(schema.quotes)
    .innerJoin(schema.quoteRequests, eq(schema.quoteRequests.id, schema.quotes.quoteRequestId))
    .where(and(eq(schema.quotes.status, "sent"), lt(schema.quotes.validUntil, today)));
  let n = 0;
  for (const { q, qr } of rows) {
    await db.update(schema.quotes).set({ status: "expired" }).where(and(eq(schema.quotes.id, q.id), eq(schema.quotes.status, "sent")));
    if (q.validUntil < todayNairobi(-14)) continue; // long-expired quotes are closed quietly
    if (!(await once(`quote:${q.id}`, null, "quote_expired"))) continue;
    await notifyUser(
      { id: qr.customerId, phone: qr.contactPhone, email: qr.contactEmail },
      "quote_expired",
      `Your quotation ${q.number ?? qr.ref} has expired`,
      `Your quotation ${q.number ?? qr.ref} for ${qr.ref} expired on ${formatDate(q.validUntil)}. Still planning the work? Reply to this message, or ask for a fresh quotation from your account, and we will update it for your dates: ${emailBase()}/account/quotes/${qr.id}`,
    );
    n++;
  }
  return n;
}

/** Jobs completed without the clock (e.g. marked done by staff) still get a review request. */
async function reviewCatchUp() {
  const db = await getDb();
  const since = new Date(Date.now() - 7 * 24 * 3600e3);
  const done = await db.select().from(schema.bookings).where(and(eq(schema.bookings.status, "completed"), gte(schema.bookings.updatedAt, since)));
  let n = 0;
  for (const b of done) {
    const before = await db.select({ key: schema.jobMessages.key }).from(schema.jobMessages).where(eq(schema.jobMessages.key, `review:${b.id}`));
    if (before.length) continue;
    await onBookingCompleted(b.id);
    n++;
  }
  return n;
}
