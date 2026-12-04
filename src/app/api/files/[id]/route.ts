import { getAttachment, readUpload, verifySignature } from "@/server/storage";

/** Private files: only reachable through a short-lived signed URL issued after an authorisation check. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  if (!verifySignature(id, url.searchParams.get("exp") ?? "", url.searchParams.get("sig") ?? "")) {
    return new Response("Link expired. Go back and open the file again.", { status: 403 });
  }
  const a = await getAttachment(id);
  if (!a) return new Response("Not found", { status: 404 });
  const buf = await readUpload(a.storageKey).catch(() => null);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": a.mime,
      "Content-Disposition": `inline; filename="${a.filename.replace(/[^\w.\- ]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
