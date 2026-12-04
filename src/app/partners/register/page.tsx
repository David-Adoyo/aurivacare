import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { RegisterForm } from "./RegisterForm";
import { families, kenyaAreas } from "@/config/services";
import { getSession } from "@/server/auth/session";
import { partnerForUser } from "@/server/services/partners";

export const metadata: Metadata = { title: "Register as a partner", robots: { index: false } };
export const instant = false;

export default async function PartnerRegister() {
  await connection();
  const u = await getSession();
  if (u && (await partnerForUser(u.id))) redirect("/partners/app");
  return (
    <section className="px-[var(--gutter)] pb-20 pt-[calc(64px+var(--gutter))]">
      <div className="mx-auto max-w-[1180px]">
        <header className="mb-10 mt-6 max-w-2xl">
          <p className="label text-ink-soft">Partner registration</p>
          <h1 className="display h2 mt-3">Join the AUVIRA CARE partner network.</h1>
          <p className="mt-4 text-ink-soft">For registered cleaning, facilities and waste companies in Nairobi. Verification takes a few working days once your documents are in.</p>
        </header>
        <RegisterForm
          families={families.map((f) => ({ value: f.slug, label: f.name }))}
          areas={kenyaAreas.slice(0, 24)}
          signedIn={!!u}
          initial={{ phone: u?.phone ?? undefined, name: u?.name ?? undefined }}
        />
      </div>
    </section>
  );
}
