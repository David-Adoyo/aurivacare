import Link from "next/link";

export function Forbidden() {
  return (
    <div className="rounded-[20px] bg-paper p-10 text-center ring-1 ring-line">
      <p className="label text-ink-soft">403</p>
      <h1 className="display mt-3 text-[2rem]">Your role does not include this area.</h1>
      <p className="mx-auto mt-3 max-w-[48ch] text-ink-soft">The attempt has been recorded in the audit log. Ask a super admin if you need access.</p>
      <Link href="/admin" className="btn btn-ink mt-6">Back to dashboard</Link>
    </div>
  );
}
