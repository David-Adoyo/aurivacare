import type { Metadata } from "next";
import { desc } from "drizzle-orm";
import { getDb, schema } from "@/server/db";
import { guard } from "@/server/auth/guard";
import { can } from "@/server/auth/permissions";
import { Forbidden } from "@/components/app/Forbidden";
import { Card, PageHead, Status, Table } from "@/components/app/ui";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { adminReview } from "@/server/actions/admin";
import { findService } from "@/config/services";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Reviews · Admin", robots: { index: false } };

export default async function AdminReviews() {
  const u = await guard("reviews");
  if (!u) return <Forbidden />;
  const db = await getDb();
  const rows = await db.select().from(schema.reviews).orderBy(desc(schema.reviews.createdAt));
  const write = can(u.roles, "reviews", "write");
  return (
    <>
      <PageHead eyebrow="Customers" title="Reviews">Reviews come only from verified, completed bookings. Publishing never edits the words; hide anything abusive or containing personal data.</PageHead>
      <Card>
        <Table
          empty="No reviews yet."
          head={["Service", "Rating", "Comment", "Received", "Status", ""]}
          rows={rows.map((r) => [
            findService(r.serviceSlug)?.service.name ?? r.serviceSlug,
            `${r.rating}/5`,
            r.comment ?? "—",
            formatDate(r.createdAt),
            <Status key="s" s={r.status} />,
            write ? (
              <ActionForm key="a" action={adminReview} className="flex gap-1">
                <input type="hidden" name="id" value={r.id} />
                {r.status !== "published" && <SubmitButton className="btn btn-ghost !min-h-9 text-xs" name="to" value="published">Publish</SubmitButton>}
                {r.status !== "hidden" && <SubmitButton className="btn btn-ghost !min-h-9 text-xs" name="to" value="hidden">Hide</SubmitButton>}
              </ActionForm>
            ) : null,
          ])}
        />
      </Card>
    </>
  );
}
