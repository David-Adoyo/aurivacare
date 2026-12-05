import "server-only";
import { and, eq, gte, lte, ne } from "drizzle-orm";
import { getDb, schema } from "../db";
import { audit, recordStatus, type Actor } from "../audit";
import { reference } from "../crypto";
import { notifyUser } from "../notify";
import { DomainError, issueInvoice, nextNumber } from "./commerce";
import { findService } from "@/config/services";
import { formatKES } from "@/lib/format";
import { frequencyOf, monthlyFromVisit, termEnd, WEEKDAYS } from "@/lib/contracts";
import type { contractRequestSchema } from "@/lib/schemas";
import type { z } from "zod";

/**
 * Regular cleaning contracts: the customer asks, operations price and offer,
 * the customer accepts online, then visits are scheduled as bookings and each
 * month is invoiced in advance. Prices are set on the server only.
 */

type Owner = { id: string; roles: string[] };
type Contract = typeof schema.cleaningContracts.$inferSelect;

const serviceName = (slug: string) => findService(slug)?.service.name ?? slug;

async function load(id: string): Promise<Contract> {
  const db = await getDb();
  const [c] = await db.select().from(schema.cleaningContracts).where(eq(schema.cleaningContracts.id, id));
  if (!c) throw new DomainError("Contract not found.", "not_found");
  return c;
}

async function move(actor: Actor, c: Contract, to: string, set: Partial<Contract> = {}, note?: string) {
  const db = await getDb();
  const moved = await db
    .update(schema.cleaningContracts)
    .set({ ...set, status: to, updatedAt: new Date() })
    .where(and(eq(schema.cleaningContracts.id, c.id), eq(schema.cleaningContracts.status, c.status)))
    .returning();
  if (!moved.length) throw new DomainError("This contract was updated by someone else. Refresh and try again.", "conflict");
  await recordStatus(actor, "contract", c.id, c.status, to, note);
  return moved[0];
}

const customerOf = (c: Contract) => ({ id: c.customerId, phone: c.contactPhone, email: c.contactEmail });

/* ───────────── Customer ───────────── */

export async function createContractRequest(user: Owner, input: z.output<typeof contractRequestSchema>) {
  const db = await getDb();
  const [c] = await db
    .insert(schema.cleaningContracts)
    .values({
      ref: reference("AUC"),
      customerId: user.id,
      serviceSlug: input.serviceSlug,
      organisation: input.organisation || null,
      propertyType: input.propertyType,
      bedrooms: input.bedrooms ?? null,
      bathrooms: input.bathrooms ?? null,
      sizeSqm: input.sizeSqm ?? null,
      area: input.area,
      address: input.address,
      frequency: input.frequency,
      visitDays: input.visitDays,
      timeWindow: input.timeWindow || null,
      termMonths: input.termMonths,
      startDate: input.startDate,
      endDate: termEnd(input.startDate, input.termMonths),
      access: input.access,
      onsiteName: input.access === "onsite_contact" ? input.onsiteName ?? null : null,
      onsitePhone: input.access === "onsite_contact" ? input.onsitePhone ?? null : null,
      contactName: input.contactName,
      contactPhone: input.contactPhone,
      contactEmail: input.contactEmail ?? null,
      customerNotes: input.customerNotes || null,
    })
    .returning();
  await recordStatus(user, "contract", c.id, null, "requested");
  await notifyUser(
    customerOf(c),
    "contract_received",
    `Contract request ${c.ref} received`,
    `We have your request for regular ${serviceName(c.serviceSlug).toLowerCase()} (${c.ref}). We will send you a contract with a fixed price to review before anything starts.`,
  );
  return c;
}

export async function respondToContract(user: Owner, id: string, accept: boolean, signedName?: string) {
  const c = await load(id);
  if (c.customerId !== user.id) throw new DomainError("Contract not found.", "not_found");
  if (c.status !== "offered") throw new DomainError("This contract is not waiting for your answer.");
  if (accept) {
    if (!signedName || signedName.trim().length < 2) throw new DomainError("Type your full name to accept the contract.");
    const done = await move(user, c, "active", { acceptedAt: new Date(), acceptedName: signedName.trim().slice(0, 100) }, "Accepted online");
    await audit(user, "accept", "contract", c.id, { number: c.number, signedName: signedName.trim() });
    await notifyUser(customerOf(c), "contract_active", `Contract ${c.number} is active`, `Thank you. Your regular ${serviceName(c.serviceSlug).toLowerCase()} starts on ${c.startDate}. We will confirm your first visits and send the first monthly invoice.`);
    return done;
  }
  return move(user, c, "declined", {}, "Declined by customer");
}

/* ───────────── Staff ───────────── */

export type ContractOffer = {
  visitCents: number;
  frequency: string;
  visitDays: string[];
  timeWindow?: string;
  termMonths: number;
  startDate: string;
  scope: string;
  extraTerms?: string;
};

export async function offerContract(actor: Actor, id: string, o: ContractOffer) {
  const c = await load(id);
  if (!["requested", "offered"].includes(c.status)) throw new DomainError("Only a new or offered contract can be (re)sent.");
  if (!frequencyOf(o.frequency)) throw new DomainError("Choose how often.");
  if (!Number.isInteger(o.visitCents) || o.visitCents <= 0) throw new DomainError("Enter the price per visit.");
  if (![3, 6, 12].includes(o.termMonths)) throw new DomainError("Choose a contract length.");
  const year = new Date().getFullYear();
  const number = c.number ?? `AUV-CON-${year}-${String(await nextNumber(`contract-${year}`)).padStart(5, "0")}`;
  const set = {
    number,
    visitCents: o.visitCents,
    monthlyCents: monthlyFromVisit(o.visitCents, o.frequency),
    frequency: o.frequency,
    visitDays: o.visitDays.filter((d) => (WEEKDAYS as readonly string[]).includes(d)),
    timeWindow: o.timeWindow || null,
    termMonths: o.termMonths,
    startDate: o.startDate,
    endDate: termEnd(o.startDate, o.termMonths),
    scope: o.scope,
    extraTerms: o.extraTerms || null,
    offeredAt: new Date(),
  };
  const done = c.status === "offered"
    ? (await (await getDb()).update(schema.cleaningContracts).set({ ...set, updatedAt: new Date() }).where(eq(schema.cleaningContracts.id, c.id)).returning())[0]
    : await move(actor, c, "offered", set, "Contract sent");
  await audit(actor, c.status === "offered" ? "update" : "offer", "contract", c.id, { number, visitCents: o.visitCents, monthlyCents: set.monthlyCents });
  await notifyUser(
    customerOf(c),
    "contract_offered",
    `Your AUVIRA contract ${number}`,
    `Your regular cleaning contract is ready: ${formatKES(o.visitCents)} per visit, about ${formatKES(set.monthlyCents)} a month, for ${o.termMonths} months from ${o.startDate}. Review and accept it in your account.`,
  );
  return done;
}

const STAFF_MOVES: Record<string, string[]> = {
  requested: ["cancelled"],
  offered: ["requested", "cancelled"],
  active: ["paused", "cancelled", "ended"],
  paused: ["active", "cancelled", "ended"],
};

export async function setContractStatus(actor: Actor, id: string, to: string, reason?: string) {
  const c = await load(id);
  if (!STAFF_MOVES[c.status]?.includes(to)) throw new DomainError(`A contract cannot move from ${c.status} to ${to}.`, "bad_transition");
  if (["cancelled", "ended"].includes(to) && !reason) throw new DomainError("Give a reason; it is kept on the contract.");
  const done = await move(actor, c, to, ["cancelled", "ended"].includes(to) ? { endedReason: reason ?? null } : {}, reason);
  // Ending or pausing stops future visits that have not started.
  if (["paused", "cancelled", "ended"].includes(to)) {
    const db = await getDb();
    const today = new Date().toISOString().slice(0, 10);
    const future = await db
      .select()
      .from(schema.bookings)
      .where(and(eq(schema.bookings.contractId, c.id), gte(schema.bookings.date, today), eq(schema.bookings.status, "scheduled")));
    for (const b of future) {
      await db.update(schema.bookings).set({ status: "cancelled", updatedAt: new Date() }).where(eq(schema.bookings.id, b.id));
      await recordStatus(actor, "booking", b.id, "scheduled", "cancelled", `Contract ${to}`);
    }
  }
  const words: Record<string, string> = { paused: "is paused", active: "is active again", cancelled: "has been cancelled", ended: "has ended", requested: "is being updated", };
  if (words[to]) await notifyUser(customerOf(c), `contract_${to}`, `Contract ${c.number ?? c.ref} ${words[to]}`, `Your regular cleaning contract ${c.number ?? c.ref} ${words[to]}.${reason ? ` ${reason}` : ""}`);
  return done;
}

/** Visit dates from `from` for `weeks` weeks, following the contract's days and frequency. */
export function visitDates(c: Pick<Contract, "frequency" | "visitDays" | "startDate" | "endDate">, from: string, weeks: number): string[] {
  const out: string[] = [];
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const days = c.frequency === "weekdays" && !c.visitDays.length ? ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] : c.visitDays;
  const start = new Date(`${from}T00:00:00Z`);
  const firstAllowed = c.startDate && c.startDate > from ? c.startDate : from;
  const until = new Date(start.getTime() + weeks * 7 * 86400e3);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  if (c.frequency === "monthly") {
    const anchor = Number((c.startDate ?? from).slice(8, 10));
    for (let d = new Date(start); d < until; d = new Date(d.getTime() + 86400e3)) if (d.getUTCDate() === anchor) out.push(iso(d));
  } else {
    const wanted = days.length ? days : [names[new Date(`${c.startDate ?? from}T00:00:00Z`).getUTCDay()]];
    const anchorWeek = Math.floor(new Date(`${c.startDate ?? from}T00:00:00Z`).getTime() / (7 * 86400e3));
    for (let d = new Date(start); d < until; d = new Date(d.getTime() + 86400e3)) {
      if (!wanted.includes(names[d.getUTCDay()])) continue;
      if (c.frequency === "fortnightly" && (Math.floor(d.getTime() / (7 * 86400e3)) - anchorWeek) % 2 !== 0) continue;
      out.push(iso(d));
    }
  }
  return out.filter((d) => d >= firstAllowed && (!c.endDate || d <= c.endDate));
}

export async function scheduleVisits(actor: Actor, id: string, from: string, weeks: number) {
  const c = await load(id);
  if (c.status !== "active") throw new DomainError("Visits can only be scheduled on an active contract.");
  if (!c.visitCents) throw new DomainError("This contract has no visit price.");
  if (weeks < 1 || weeks > 8) throw new DomainError("Schedule between 1 and 8 weeks at a time.");
  const dates = visitDates(c, from, weeks);
  if (!dates.length) throw new DomainError("No visit days fall in that period. Check the start date and visit days.");
  const db = await getDb();
  const existing = new Set(
    (await db.select({ date: schema.bookings.date }).from(schema.bookings).where(and(eq(schema.bookings.contractId, c.id), ne(schema.bookings.status, "cancelled")))).map((b) => b.date),
  );
  const fresh = dates.filter((d) => !existing.has(d));
  for (const date of fresh) {
    const [b] = await db
      .insert(schema.bookings)
      .values({
        ref: reference("AUV"),
        customerId: c.customerId,
        serviceSlug: c.serviceSlug,
        status: "scheduled",
        area: c.area,
        address: c.address,
        propertyType: c.propertyType,
        bedrooms: c.bedrooms,
        bathrooms: c.bathrooms,
        sizeSqm: c.sizeSqm,
        frequency: c.frequency,
        date,
        timeWindow: c.timeWindow,
        instructions: `Contract ${c.number}. Access: ${c.access === "onsite_contact" ? `${c.onsiteName} (${c.onsitePhone}) on site` : c.access === "caretaker" ? "caretaker / reception lets the team in" : "customer on site"}.${c.scope ? ` Scope: ${c.scope}` : ""}`.slice(0, 1500),
        contactName: c.contactName,
        contactPhone: c.contactPhone,
        contactEmail: c.contactEmail,
        priceCents: c.visitCents,
        contractId: c.id,
        onsiteConfirmed: true,
        onsiteName: c.onsiteName,
        onsitePhone: c.onsitePhone,
      })
      .returning();
    await recordStatus(actor, "booking", b.id, null, "scheduled", `Contract ${c.number} visit`);
  }
  await audit(actor, "schedule_visits", "contract", c.id, { from, weeks, created: fresh.length, skipped: dates.length - fresh.length });
  if (fresh.length)
    await notifyUser(customerOf(c), "contract_visits", `${fresh.length} visit${fresh.length === 1 ? "" : "s"} scheduled`, `Your next visits under contract ${c.number}: ${fresh.slice(0, 6).join(", ")}${fresh.length > 6 ? "…" : ""}. See them in your account.`);
  return { created: fresh.length, skipped: dates.length - fresh.length };
}

const monthName = (ym: string) => new Intl.DateTimeFormat("en-KE", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));

/** One invoice per contract per month, for the visits scheduled in that month. */
export async function billContractMonth(actor: Actor, id: string, month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) throw new DomainError("Choose a month.");
  const c = await load(id);
  if (!["active", "paused", "ended"].includes(c.status)) throw new DomainError("Only an accepted contract can be invoiced.");
  const db = await getDb();
  const [already] = await db.select().from(schema.invoices).where(and(eq(schema.invoices.contractId, c.id), eq(schema.invoices.billingMonth, month)));
  if (already) throw new DomainError(`${monthName(month)} is already invoiced (${already.number}).`);
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const visits = await db
    .select()
    .from(schema.bookings)
    .where(and(eq(schema.bookings.contractId, c.id), gte(schema.bookings.date, `${month}-01`), lte(schema.bookings.date, last), ne(schema.bookings.status, "cancelled")));
  if (!visits.length) throw new DomainError(`No visits are scheduled in ${monthName(month)}. Schedule them first.`);
  const inv = await issueInvoice(actor, {
    customerId: c.customerId,
    buyerName: c.organisation ?? c.contactName,
    lines: [{ description: `${serviceName(c.serviceSlug)}, ${monthName(month)}: ${visits.length} visit${visits.length === 1 ? "" : "s"} (contract ${c.number})`, quantity: visits.length, unitCents: c.visitCents ?? 0 }],
  });
  await db.update(schema.invoices).set({ contractId: c.id, billingMonth: month }).where(eq(schema.invoices.id, inv.id));
  await notifyUser(customerOf(c), "contract_invoice", `Invoice ${inv.number} for ${monthName(month)}`, `Your invoice for ${monthName(month)} under contract ${c.number} is ${formatKES(inv.totalCents)}. Pay it by M-Pesa from your account.`, { email: false }); // the invoice email itself goes out automatically
  return inv;
}
