// Create (or promote) a super admin. Run against the target database:
//   DATABASE_URL=... AUTH_SECRET=... npx tsx --conditions=react-server scripts/create-admin.mts email@example.com "Full Name"
// Prints a one-time random password; the admin must sign in with it plus a second-step code.
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../src/server/db";
import { hashPassword } from "../src/server/crypto";

const [email, name] = process.argv.slice(2);
if (!email || !email.includes("@")) {
  console.error("Usage: create-admin <email> [name]");
  process.exit(1);
}
const db = await getDb();
const holders = await db.select({ userId: schema.userRoles.userId, email: schema.users.email }).from(schema.userRoles).innerJoin(schema.users, eq(schema.users.id, schema.userRoles.userId)).where(eq(schema.userRoles.role, "super_admin"));
if (holders.filter((h) => h.email !== email.toLowerCase()).length >= 2) {
  console.error(`There are already 2 super administrators (the maximum). Remove one in Admin → Accounts & roles first.`);
  process.exit(1);
}
const password = randomBytes(15).toString("base64url");
const lower = email.toLowerCase();
let [u] = await db.select().from(schema.users).where(eq(schema.users.email, lower));
if (u) await db.update(schema.users).set({ passwordHash: hashPassword(password) }).where(eq(schema.users.id, u.id));
else [u] = await db.insert(schema.users).values({ email: lower, name: name ?? null, passwordHash: hashPassword(password) }).returning();
await db.insert(schema.userRoles).values({ userId: u.id, role: "super_admin", grantedBy: "cli" }).onConflictDoNothing();
await db.insert(schema.auditLogs).values({ actorUserId: "cli", actorRoles: "system", action: "permission_change", resourceType: "user", resourceId: u.id, meta: { role: "super_admin", via: "cli" } });
console.log(`Super admin ready: ${lower}\nOne-time password: ${password}\nStore it in a password manager. Re-run this command to rotate it.`);
process.exit(0);
