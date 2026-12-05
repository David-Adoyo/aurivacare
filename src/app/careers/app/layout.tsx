import { Shell } from "@/components/app/Shell";
import { getSession } from "@/server/auth/session";

export const instant = false;

/** Applicant + employee portal. Each page enforces its own role and sends visitors to the right login. */
export default async function CareersPortalLayout({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  const employee = !!user?.roles.includes("employee");
  const applicant = !!user?.roles.includes("applicant");
  if (!user || (!employee && !applicant)) return <>{children}</>;
  const nav = [
    ...(employee ? [{ href: "/careers/app/shifts", label: "My shifts" }] : []),
    ...(applicant ? [{ href: "/careers/app", label: "Applications" }, { href: "/careers/app#training", label: "Training" }] : []),
    { href: "/careers/vacancies", label: "Vacancies" },
  ];
  return (
    <Shell user={user} title={employee ? "Employee" : "Applicant"} nav={nav}>
      {children}
    </Shell>
  );
}
