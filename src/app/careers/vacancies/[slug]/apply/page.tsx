import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ApplyForm } from "./ApplyForm";
import { vacancyBySlug } from "@/server/services/recruitment";
import { getSession } from "@/server/auth/session";
import { families, kenyaAreas } from "@/config/services";

export const metadata: Metadata = { title: "Apply", robots: { index: false } };
export const instant = false;

export default async function ApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const v = await vacancyBySlug(slug);
  if (!v || v.status !== "open") notFound();
  const u = await getSession();
  return (
    <section className="px-[var(--gutter)] pb-20 pt-[calc(64px+var(--gutter))]">
      <div className="mx-auto max-w-[1180px]">
        <header className="mb-10 mt-6 max-w-2xl">
          <p className="label text-ink-soft">Apply</p>
          <h1 className="display h2 mt-3">{v.title}</h1>
          <p className="mt-4 text-ink-soft">Three short steps. You can track your application and interviews from your phone afterwards.</p>
        </header>
        <ApplyForm
          vacancyId={v.id}
          areas={v.areas.length ? v.areas : kenyaAreas.slice(0, 12)}
          categories={families.map((f) => f.name)}
          signedIn={!!u}
          initial={{ name: u?.name ?? undefined, phone: u?.phone ?? undefined, email: u?.email ?? undefined }}
        />
      </div>
    </section>
  );
}
