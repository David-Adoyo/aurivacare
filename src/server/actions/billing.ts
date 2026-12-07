"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { getSession, requireStaff } from "../auth/session";
import { rateLimit } from "../ratelimit";
import { sendInvoiceEmail, sendReceiptEmail } from "../billing-mail";
import type { ActionState } from "@/lib/action";
import { fail, str } from "./util";
import { issueCreditNote, recordManual, submitInvoice } from "../services/etims";

function outcome(r: { status: string; error?: string }, what: string, to?: string | null, staff = false): ActionState {
  if (r.status === "sent") return { ok: true, message: `${what} emailed${to ? ` to ${to}` : ""}.` };
  if (r.status === "simulated") return { ok: true, message: `${what} prepared. Email sending is switched off right now (paused until the sending domain is verified), so it was logged but not delivered.` };
  if (r.status === "no_email") return { ok: false, message: staff ? "This customer has no email address on their account or booking." : "There is no email address on this account. Add one in Settings first." };
  return { ok: false, message: `The email could not be sent${r.error ? ` (${r.error})` : ""}. Try again in a few minutes.` };
}

/** Customer: email me a copy of my invoice, or the receipt for one of my payments. */
export async function customerEmailCopy(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const u = await getSession();
    if (!u) return { ok: false, message: "Please sign in again." };
    const limit = await rateLimit(`billing-copy:${u.id}`, 5, 3600);
    if (!limit.ok) return { ok: false, message: "You have asked for several copies already. Please try again later." };
    const db = await getDb();
    const paymentId = str(fd, "paymentId");
    if (paymentId) {
      const [p] = await db.select().from(schema.payments).where(and(eq(schema.payments.id, paymentId), eq(schema.payments.customerId, u.id)));
      if (!p) return { ok: false, message: "Receipt not found." };
      return outcome(await sendReceiptEmail(p.id, u), "Your receipt was", u.email);
    }
    const [inv] = await db.select().from(schema.invoices).where(and(eq(schema.invoices.id, str(fd, "invoiceId")), eq(schema.invoices.customerId, u.id)));
    if (!inv) return { ok: false, message: "Invoice not found." };
    return outcome(await sendInvoiceEmail(inv.id, u), "Your invoice was", u.email);
  } catch (e) {
    return fail(e);
  }
}

/** Staff: send the invoice (or a payment's receipt) to the customer again. */
export async function adminEmailBilling(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const u = await requireStaff("invoices", "write");
    const paymentId = str(fd, "paymentId");
    if (paymentId) return outcome(await sendReceiptEmail(paymentId, u), "Receipt", null, true);
    return outcome(await sendInvoiceEmail(str(fd, "invoiceId"), u), "Invoice", null, true);
  } catch (e) {
    return fail(e);
  }
}

/* KRA eTIMS (finance) */

export async function adminEtimsSend(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireStaff("invoices", "write");
  const id = str(fd, "invoiceId");
  const r = await submitInvoice(id);
  revalidatePath(`/admin/invoices/${id}`);
  if (r.outcome === "submitted") return { ok: true, message: "Signed by KRA. The invoice now carries the eTIMS details and QR code." };
  return { ok: false, message: r.message ?? "Not sent." };
}

export async function adminEtimsRecord(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("invoices", "write");
  const id = str(fd, "invoiceId");
  try {
    const signedAt = str(fd, "signedAt");
    await recordManual(u, id, {
      sdcId: str(fd, "sdcId"),
      rcptNo: Number(str(fd, "rcptNo")),
      internalData: str(fd, "internalData") || null,
      signature: str(fd, "signature"),
      signedAt: signedAt ? new Date(`${signedAt}:00+03:00`) : null,
    });
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/admin/invoices/${id}`);
  return { ok: true, message: "eTIMS details saved. They now print on the invoice with the KRA QR code." };
}

export async function adminCreditNote(_: ActionState, fd: FormData): Promise<ActionState> {
  const u = await requireStaff("invoices", "write");
  let cn;
  try {
    cn = await issueCreditNote(u, str(fd, "invoiceId"), str(fd, "reason"));
  } catch (e) {
    return fail(e);
  }
  if (cn.etimsStatus === "pending") await submitInvoice(cn.id);
  redirect(`/admin/invoices/${cn.id}`);
}
