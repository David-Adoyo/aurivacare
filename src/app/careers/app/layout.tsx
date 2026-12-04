import { Shell } from "@/components/app/Shell";
import { requireRole } from "@/server/auth/session";

export const instant = false;

export default async function ApplicantLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("applicant", "/careers/app");
  return (
    <Shell user={user} title="Applicant" nav={[{ href: "/careers/app", label: "Applications" }, { href: "/careers/app#training", label: "Training" }, { href: "/careers/vacancies", label: "Vacancies" }]}>
      {children}
    </Shell>
  );
}
