import { NextResponse } from "next/server";
import { getSession, staffRoles } from "@/server/auth/session";

/**
 * Who is signed in, for the site header. Returns only a first name and the
 * portals this user can open; never contact details. Not cached.
 */
export async function GET() {
  const u = await getSession();
  const headers = { "Cache-Control": "private, no-store" };
  if (!u) return NextResponse.json({ user: null }, { headers });
  const portals: { href: string; label: string }[] = [];
  if (u.roles.includes("customer")) portals.push({ href: "/account", label: "My bookings" });
  if (u.roles.includes("partner")) portals.push({ href: "/partners/app", label: "Partner portal" });
  if (u.roles.includes("employee")) portals.push({ href: "/careers/app/shifts", label: "My shifts" });
  if (u.roles.includes("applicant")) portals.push({ href: "/careers/app", label: "My applications" });
  if (staffRoles(u).length > 0 && u.mfa) portals.push({ href: "/admin", label: "Admin" });
  if (portals.length === 0) portals.push({ href: "/account", label: "My account" });
  const first = (u.name ?? "").trim().split(/\s+/)[0] || null;
  return NextResponse.json({ user: { name: first, portals } }, { headers });
}
