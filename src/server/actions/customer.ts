"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { audit } from "../audit";
import { rateLimit } from "../ratelimit";
import { notify } from "../notify";
import { createSession, getSession, grantRole, issueOtp, requireUser, upsertVerifiedUser, verifyOtp, type SessionUser } from "../auth/session";
import type { Role } from "../auth/permissions";
import {
  acceptBookingPrice, cancelBooking, createBooking, createQuoteRequest, initiatePayment, reconcilePayment, requestReschedule, respondToQuote,
  handleMpesaCallback, DomainError,
} from "../services/commerce";
import { simulatorDecide } from "../payments/provider";
import { bookingSchema, contactSchema, contractRequestSchema, formToObject, quoteSchema, ADDONS, REQUIREMENTS } from "@/lib/schemas";
import { createContractRequest, respondToContract } from "../services/contracts";
import { normalisePhone, todayNairobi } from "@/lib/format";
import { getBusiness } from "@/server/business";
import type { ActionState } from "@/lib/action";
import { fail, str } from "./util";

/**
 * Inline phone verification for guests. Returns the signed-in user, or an
 * ActionState asking for / rejecting the code.
 */
export async function verifiedUser(fd: FormData, phone: string, role: Role, name: string | null): Promise<SessionUser | { state: ActionState }> {
  const s = await getSession();
  if (s) {
    if (!s.roles.includes(role)) await grantRole(s.id, role);
    return { ...s, roles: [...new Set([...s.roles, role])] };
  }
  const code = str(fd, "code");
  if (!code) {
    const r = await issueOtp(phone, "login");
    if (!r.ok) return { state: { ok: false, message: r.error } };
    return { state: { ok: false, message: `We sent a 6-digit code to ${phone}. Enter it to confirm.`, data: { needCode: true, phone, sandboxCode: r.sandboxCode } } };
  }
  if (!(await verifyOtp(phone, "login", code))) {
    return { state: { ok: false, errors: { code: "That code is wrong or has expired." }, data: { needCode: true, phone } } };
  }
  const u = await upsertVerifiedUser(phone, role, name);
  await createSession(u.id);
  return { id: u.id, name: u.name ?? name, email: u.email, phone: u.phone, roles: [role], mfa: false, isDemo: u.isDemo, notifySms: u.notifySms, notifyEmail: u.notifyEmail };
}

export async function submitBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  let bookingId: string;
  try {
    const input = bookingSchema.parse(formToObject(fd, ["addons"]));
    const biz = await getBusiness();
    if (!biz.serviceOn(input.serviceSlug)) return { ok: false, message: "This service is not available right now. Please choose another service or contact us." };
    if (!biz.isBookable(input.serviceSlug)) return { ok: false, message: "This service needs a quote. We have kept your details: continue on the quote form.", data: { quote: true } };
    const lead = biz.leadDays();
    if (input.date && input.date < todayNairobi(lead)) return { ok: false, errors: { date: "Choose a later date." } };
    const u = await verifiedUser(fd, input.contactPhone, "customer", input.contactName);
    if ("state" in u) return u.state;
    const rl = await rateLimit(`booking:${u.id}`, 10, 3600);
    if (!rl.ok) return { ok: false, message: "You have made a lot of bookings in a short time. Please contact us." };
    const b = await createBooking(u, input);
    bookingId = b.id;
  } catch (e) {
    return fail(e);
  }
  redirect(`/account/bookings/${bookingId}?new=1`);
}

export async function submitQuote(_: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const input = quoteSchema.parse(formToObject(fd, ["requirements"]));
    if (input.serviceSlug && !(await getBusiness()).serviceOn(input.serviceSlug)) return { ok: false, message: "This service is not available right now. Please choose another service or contact us." };
    const u = await verifiedUser(fd, input.contactPhone, "customer", input.contactName);
    if ("state" in u) return u.state;
    const rl = await rateLimit(`quote:${u.id}`, 10, 3600);
    if (!rl.ok) return { ok: false, message: "Too many requests. Please contact us directly." };
    const q = await createQuoteRequest(u, input);
    id = q.id;
  } catch (e) {
    return fail(e);
  }
  redirect(`/account/quotes/${id}?new=1`);
}

export async function submitContractRequest(_: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    const input = contractRequestSchema.parse(formToObject(fd, ["visitDays"]));
    if (input.startDate < todayNairobi((await getBusiness()).leadDays())) return { ok: false, errors: { startDate: "Choose a later start date." } };
    const u = await verifiedUser(fd, input.contactPhone, "customer", input.contactName);
    if ("state" in u) return u.state;
    const rl = await rateLimit(`contract:${u.id}`, 5, 3600);
    if (!rl.ok) return { ok: false, message: "Too many requests. Please contact us directly." };
    const c = await createContractRequest(u, input);
    id = c.id;
  } catch (e) {
    return fail(e);
  }
  redirect(`/account/contracts/${id}?new=1`);
}

export async function respondContract(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireUser();
  const id = str(fd, "contractId");
  const accept = str(fd, "decision") === "accept";
  try {
    if (accept && str(fd, "agree") !== "on") {
      const message = "Tick the box to confirm you agree to the contract terms.";
      return { ok: false, message, errors: { agree: message } };
    }
    await respondToContract(u, id, accept, str(fd, "signedName"));
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/account", "layout");
  redirect(`/account/contracts/${id}?done=${accept ? "accepted" : "declined"}`);
}

void ADDONS;
void REQUIREMENTS;

export async function acceptPrice(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireUser();
  let invoiceId: string;
  try {
    const inv = await acceptBookingPrice(u, str(fd, "bookingId"));
    invoiceId = inv.id;
  } catch (e) {
    return fail(e);
  }
  redirect(`/account/invoices/${invoiceId}`);
}

export async function cancelMyBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireUser();
  try {
    await cancelBooking(u, str(fd, "bookingId"), str(fd, "reason") || undefined);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/account", "layout");
  return { ok: true, message: "Booking cancelled. Any refund follows our cancellation policy and is handled by our team." };
}

export async function rescheduleMyBooking(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireUser();
  const date = str(fd, "date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < todayNairobi(1)) return { ok: false, errors: { date: "Choose a date from tomorrow onwards." } };
  try {
    await requestReschedule(u, str(fd, "bookingId"), date, str(fd, "timeWindow") || undefined);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/account", "layout");
  return { ok: true, message: "Reschedule requested. We will confirm the new time." };
}

export async function answerQuote(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireUser();
  const accept = str(fd, "decision") === "accept";
  let invoiceId: string | null = null;
  try {
    const inv = await respondToQuote(u, str(fd, "quoteId"), accept);
    invoiceId = inv?.id ?? null;
  } catch (e) {
    return fail(e);
  }
  if (invoiceId) redirect(`/account/invoices/${invoiceId}`);
  revalidatePath("/account", "layout");
  return { ok: true, message: "Quote declined. Thank you for letting us know." };
}

export async function payInvoice(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireUser();
  const phone = normalisePhone(str(fd, "phone"));
  if (!phone) return { ok: false, errors: { phone: "Enter the M-Pesa number to charge, e.g. 0712 345 678." } };
  const purpose = (["full", "deposit", "balance"].includes(str(fd, "purpose")) ? str(fd, "purpose") : "full") as "full" | "deposit" | "balance";
  try {
    await initiatePayment(u, str(fd, "invoiceId"), phone, purpose);
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/account/invoices/${str(fd, "invoiceId")}`);
  return { ok: true, message: `Check your phone (${phone}) and enter your M-Pesa PIN to approve.` };
}

export async function checkPayment(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireUser();
  const db = await getDb();
  const [p] = await db.select().from(schema.payments).where(and(eq(schema.payments.id, str(fd, "paymentId")), eq(schema.payments.customerId, u.id)));
  if (!p) return { ok: false, message: "Payment not found." };
  const fresh = await reconcilePayment(p.id);
  revalidatePath(`/account/invoices/${p.invoiceId}`);
  return fresh?.status === "pending" ? { ok: true, message: "Still waiting for M-Pesa to confirm." } : { ok: true };
}

/** Sandbox only: play the customer's phone. Produces a Daraja-shaped callback through the real handler. */
export async function simulatePhone(_: ActionState, fd: FormData): Promise<ActionState> {
  if (process.env.APP_ENV === "production" || process.env.VERCEL_ENV === "production") throw new DomainError("Not available.");
  const u = await requireUser();
  const db = await getDb();
  const [p] = await db.select().from(schema.payments).where(and(eq(schema.payments.id, str(fd, "paymentId")), eq(schema.payments.customerId, u.id)));
  if (!p || p.provider !== "mpesa_simulator" || !p.checkoutRequestId) return { ok: false, message: "Nothing to simulate." };
  const approve = str(fd, "decision") === "approve";
  const receipt = simulatorDecide(p.checkoutRequestId, approve);
  await handleMpesaCallback(
    {
      Body: {
        stkCallback: {
          MerchantRequestID: p.merchantRequestId ?? "",
          CheckoutRequestID: p.checkoutRequestId,
          ResultCode: approve ? 0 : 1032,
          ResultDesc: approve ? "The service request is processed successfully." : "Request cancelled by user",
          CallbackMetadata: approve
            ? { Item: [{ Name: "Amount", Value: p.amountCents / 100 }, { Name: "MpesaReceiptNumber", Value: receipt }, { Name: "PhoneNumber", Value: Number((p.phone ?? "").replace("+", "")) }] }
            : undefined,
        },
      },
    },
    "mpesa_simulator",
  );
  revalidatePath(`/account/invoices/${p.invoiceId}`);
  return { ok: true };
}

export async function leaveReview(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireUser();
  const rating = Number(str(fd, "rating"));
  if (!(rating >= 1 && rating <= 5)) return { ok: false, errors: { rating: "Choose a rating from 1 to 5." } };
  const db = await getDb();
  const [b] = await db.select().from(schema.bookings).where(and(eq(schema.bookings.id, str(fd, "bookingId")), eq(schema.bookings.customerId, u.id)));
  if (!b || !["completed", "reviewed"].includes(b.status)) return { ok: false, message: "You can review a booking once it is completed." };
  // Reviews come only from verified completed bookings, and are moderated before publishing.
  await db.insert(schema.reviews).values({ bookingId: b.id, customerId: u.id, serviceSlug: b.serviceSlug, rating, comment: str(fd, "comment").slice(0, 1500) || null }).onConflictDoNothing();
  if (b.status === "completed") {
    await db.update(schema.bookings).set({ status: "reviewed" }).where(eq(schema.bookings.id, b.id));
  }
  revalidatePath(`/account/bookings/${b.id}`);
  return { ok: true, message: "Thank you. Your review will appear once our team has checked it." };
}

export async function raiseComplaint(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireUser();
  const body = str(fd, "body");
  if (body.length < 10) return { ok: false, errors: { body: "Tell us what happened (10+ characters)." } };
  const db = await getDb();
  const bookingId = str(fd, "bookingId") || null;
  if (bookingId) {
    const [b] = await db.select().from(schema.bookings).where(and(eq(schema.bookings.id, bookingId), eq(schema.bookings.customerId, u.id)));
    if (!b) return { ok: false, message: "Booking not found." };
  }
  const kind = ["complaint", "incident", "damage", "reclean"].includes(str(fd, "kind")) ? str(fd, "kind") : "complaint";
  const [c] = await db.insert(schema.complaints).values({ customerId: u.id, bookingId, kind, body: body.slice(0, 4000) }).returning();
  await audit(u, "create", "complaint", c.id);
  return { ok: true, message: kind === "reclean" ? "Thank you. We will call you to book your free re-clean." : "Thank you. A member of our team will contact you." };
}

export async function updatePreferences(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireUser();
  const db = await getDb();
  const name = str(fd, "name").slice(0, 100);
  await db.update(schema.users).set({ notifySms: fd.get("notifySms") === "on", notifyEmail: fd.get("notifyEmail") === "on", ...(name ? { name } : {}) }).where(eq(schema.users.id, u.id));
  revalidatePath("/account/settings");
  return { ok: true, message: "Preferences saved." };
}

export async function requestDeletion(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireUser();
  if (str(fd, "confirm") !== "DELETE") return { ok: false, errors: { confirm: "Type DELETE to confirm." } };
  const db = await getDb();
  await db.update(schema.users).set({ deletionRequestedAt: new Date() }).where(eq(schema.users.id, u.id));
  await audit(u, "deletion_requested", "user", u.id);
  return { ok: true, message: "Deletion requested. We will erase your data within 30 days, except records the law requires us to keep (such as tax invoices)." };
}

export async function addProperty(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireUser();
  const label = str(fd, "label");
  const area = str(fd, "area");
  const address = str(fd, "address");
  const errors: Record<string, string> = {};
  if (label.length < 2) errors.label = "Give it a short name, e.g. Home.";
  if (area.length < 2) errors.area = "Enter the area.";
  if (address.length < 5) errors.address = "Enter the full address.";
  if (Object.keys(errors).length) return { ok: false, errors };
  const db = await getDb();
  await db.insert(schema.customerProperties).values({ userId: u.id, label, area, address, propertyType: str(fd, "propertyType") || null });
  revalidatePath("/account/settings");
  return { ok: true, message: "Address saved." };
}

export async function removeProperty(fd: FormData) {
  const u = await requireUser();
  const db = await getDb();
  await db.delete(schema.customerProperties).where(and(eq(schema.customerProperties.id, str(fd, "id")), eq(schema.customerProperties.userId, u.id)));
  revalidatePath("/account/settings");
}

export async function sendContact(_: ActionState, fd: FormData): Promise<ActionState> {
  if (str(fd, "website")) return { ok: true, message: "Thank you. We will be in touch." }; // honeypot
  try {
    const input = contactSchema.parse(formToObject(fd));
    if (!input.email && !input.phone) return { ok: false, errors: { phone: "Give us a phone number or email so we can reply." } };
    const rl = await rateLimit(`contact:${input.phone ?? input.email}`, 5, 3600);
    if (!rl.ok) return { ok: false, message: "We have your earlier messages. Please wait before sending more." };
    const db = await getDb();
    await db.insert(schema.contactMessages).values({ name: input.name, email: input.email ?? null, phone: input.phone ?? null, topic: input.topic, body: input.body });
    return { ok: true, message: "Thank you. Your message has reached our team and we will reply as soon as we can." };
  } catch (e) {
    return fail(e);
  }
}

export async function outOfAreaLead(_: ActionState, fd: FormData): Promise<ActionState> {
  const phone = normalisePhone(str(fd, "phone"));
  if (!phone) return { ok: false, errors: { phone: "Enter a Kenyan mobile number." } };
  const rl = await rateLimit(`lead:${phone}`, 3, 86400);
  if (!rl.ok) return { ok: true, message: "You are already on the list." };
  const db = await getDb();
  await db.insert(schema.leads).values({ kind: "out_of_area", area: str(fd, "area").slice(0, 80) || null, phone });
  await notify({ to: phone, channel: "sms", template: "lead_ack", body: "AUVIRA: thanks, we will text you when we reach your area." });
  return { ok: true, message: "Thank you. We will text you when we reach your area." };
}
