import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/server/auth/session";
import { trainingFor } from "@/server/services/recruitment";
import { completeModuleAction } from "@/server/actions/careers";
import { Card, PageHead } from "@/components/app/ui";

export const metadata: Metadata = { title: "Training", robots: { index: false } };

export default async function TrainingModule({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireRole("applicant", "/careers/app");
  const { id } = await params;
  const all = await trainingFor(u.id);
  const m = all.find((x) => x.id === id);
  if (!m) notFound();
  return (
    <>
      <PageHead eyebrow={`Module ${m.position}`} title={m.title}>{m.summary}</PageHead>
      <Card className="max-w-3xl">
        <div className="grid gap-4 text-[1.02rem] leading-relaxed">
          {m.body.split("\n\n").map((p, i) => <p key={i}>{p}</p>)}
        </div>
        <div className="mt-8 flex flex-wrap gap-2 border-t border-line pt-6">
          {m.completed ? (
            <p className="font-semibold text-success">Completed ✓</p>
          ) : (
            <form action={completeModuleAction}>
              <input type="hidden" name="moduleId" value={m.id} />
              <button className="btn btn-lime">Mark as complete</button>
            </form>
          )}
          <Link href="/careers/app#training" className="btn btn-ghost">Back to training</Link>
        </div>
      </Card>
    </>
  );
}
