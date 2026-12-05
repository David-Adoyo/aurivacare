import { getSession } from "@/server/auth/session";
import { logDocument, staffCan } from "@/server/documents";
import { invoicePdfFor, receiptPdfFor } from "@/server/billing-mail";

/** The same branded PDF that is emailed: /api/documents/invoice/<invoiceId> or /api/documents/receipt/<paymentId>. */
export async function GET(_: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const u = await getSession();
  if (!u) return new Response("Please sign in.", { status: 401 });
  const rec = kind === "receipt" ? await receiptPdfFor(id) : null;
  const r = kind === "invoice" ? await invoicePdfFor(id) : rec;
  if (!r || (!staffCan(u, "invoices") && r.x.inv.customerId !== u.id)) return new Response("Not found", { status: 404 });
  await logDocument(u, `${kind}_pdf`, id);
  const name = rec ? (rec.p.receiptNumber ?? "receipt") : r.x.inv.number;
  return new Response(Buffer.from(r.pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
