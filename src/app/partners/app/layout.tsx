import { Shell } from "@/components/app/Shell";
import { requireRole } from "@/server/auth/session";

export const instant = false;

export default async function PartnerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("partner", "/partners/app");
  return (
    <Shell user={user} title="Partner portal" nav={[{ href: "/partners/app", label: "Dashboard" }, { href: "/partners/app#documents", label: "Documents" }, { href: "/partners/app#payouts", label: "Payouts" }]}>
      {children}
    </Shell>
  );
}
