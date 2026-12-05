import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge of the app (Next 16 "proxy", formerly middleware):
 * 1. Portals without a session cookie get a real HTTP redirect to /login
 *    (full permission checks still happen server-side in each page/action).
 * 2. Admin-managed redirects (Admin → SEO → Redirects), cached for 60 s.
 */
const PORTALS: [string, string][] = [
  ["/admin", "staff"],
  ["/account", "customer"],
  ["/partners/app", "partner"],
  ["/careers/app/shifts", "employee"],
  ["/careers/app", "applicant"],
  ["/documents/letter", "staff"],
  ["/documents", "customer"],
];

type Rule = { to: string; code: number };
let cache: { at: number; map: Map<string, Rule> } | null = null;

async function rules(): Promise<Map<string, Rule>> {
  if (cache && Date.now() - cache.at < 60_000) return cache.map;
  const { getDb, schema } = await import("@/server/db");
  const db = await getDb();
  const rows = await db.select().from(schema.redirects);
  cache = { at: Date.now(), map: new Map(rows.map((r) => [r.from, { to: r.to, code: r.code }])) };
  return cache.map;
}

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  const portal = PORTALS.find(([p]) => pathname === p || pathname.startsWith(p + "/"));
  if (portal && !req.cookies.has("auvira_session")) {
    const url = new URL("/login", req.url);
    url.searchParams.set("as", portal[1]);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url, 307);
  }

  if (!portal) {
    try {
      const r = (await rules()).get(pathname.replace(/\/$/, "") || "/");
      if (r && r.to !== pathname) return NextResponse.redirect(new URL(r.to, req.url), r.code === 302 || r.code === 307 ? r.code : 308);
    } catch {
      // Never block the site on a redirect lookup failure.
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/|api/|images/|icon|apple-icon|favicon|sitemap.xml|robots.txt|.*\\.[a-z0-9]+$).*)"],
};
