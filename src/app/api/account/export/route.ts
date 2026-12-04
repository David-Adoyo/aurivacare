import { eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { getSession } from "@/server/auth/session";
import { audit } from "@/server/audit";

/** Data-subject access request: everything we hold that is linked to the signed-in user. */
export async function GET() {
  const u = await getSession();
  if (!u) return new Response("Sign in first.", { status: 401 });
  const db = await getDb();
  const [user, roles, bookings, quoteRequests, invoices, payments, properties, reviews, complaints, notifications, applications, partner] = await Promise.all([
    db.select().from(schema.users).where(eq(schema.users.id, u.id)),
    db.select().from(schema.userRoles).where(eq(schema.userRoles.userId, u.id)),
    db.select().from(schema.bookings).where(eq(schema.bookings.customerId, u.id)),
    db.select().from(schema.quoteRequests).where(eq(schema.quoteRequests.customerId, u.id)),
    db.select().from(schema.invoices).where(eq(schema.invoices.customerId, u.id)),
    db.select().from(schema.payments).where(eq(schema.payments.customerId, u.id)),
    db.select().from(schema.customerProperties).where(eq(schema.customerProperties.userId, u.id)),
    db.select().from(schema.reviews).where(eq(schema.reviews.customerId, u.id)),
    db.select().from(schema.complaints).where(eq(schema.complaints.customerId, u.id)),
    db.select().from(schema.notifications).where(eq(schema.notifications.userId, u.id)),
    db.select().from(schema.jobApplications).where(eq(schema.jobApplications.userId, u.id)),
    db.select().from(schema.partnerCompanies).where(eq(schema.partnerCompanies.ownerUserId, u.id)),
  ]);
  const invoiceLines = invoices.length ? await db.select().from(schema.invoiceLines).where(inArray(schema.invoiceLines.invoiceId, invoices.map((i) => i.id))) : [];
  const safeUser = user.map((x) => ({ ...x, passwordHash: undefined }));
  await audit(u, "data_export", "user", u.id);
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), user: safeUser, roles, bookings, quoteRequests, invoices, invoiceLines, payments, properties, reviews, complaints, notifications, applications, partner }, null, 2);
  return new Response(body, {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="auvira-data-${u.id.slice(0, 8)}.json"`, "Cache-Control": "no-store" },
  });
}
