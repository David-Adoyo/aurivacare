import { Shell } from "@/components/app/Shell";
import { requireRole } from "@/server/auth/session";

export const instant = false;

const nav = [
  { href: "/account", label: "Overview" },
  { href: "/book", label: "Book a clean" },
  { href: "/regular-cleaning", label: "Regular cleaning" },
  { href: "/quote", label: "Request a quote" },
  { href: "/account/settings", label: "Settings" },
];

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("customer", "/account");
  return (
    <Shell user={user} title="Customer account" nav={nav}>
      {children}
    </Shell>
  );
}
