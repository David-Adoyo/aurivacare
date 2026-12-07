import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { exportPendingCsv, markExported } from "@/server/services/etims";

/** CSV of invoices KRA has not signed yet, for the eTIMS portal; marks them as handled manually. */
export async function GET() {
  const u = await requireStaff();
  if (!can(u.roles, "invoices", "export")) return new Response("Forbidden", { status: 403 });
  const { csv, ids } = await exportPendingCsv();
  await markExported(u, ids);
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="etims-export-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" },
  });
}
