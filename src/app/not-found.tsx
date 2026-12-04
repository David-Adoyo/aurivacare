import Link from "next/link";
import { ArrowRight } from "@/components/ui/icons";

export default function NotFound() {
  return (
    <section className="px-[var(--gutter)] pt-[var(--gutter)]">
      <div className="relative mx-auto grid min-h-[70vh] max-w-[1520px] place-items-center overflow-hidden rounded-[28px] bg-mist px-6 pb-16 pt-32 text-center">
        <div>
          <p className="label text-ink-soft">Page in build</p>
          <h1 className="display h2 mx-auto mt-5 max-w-[16ch]">This page is coming in a later phase.</h1>
          <p className="mx-auto mt-5 max-w-[44ch] text-ink-soft">
            The homepage is ready for review. Inner pages are built next, one template at a time.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/" className="btn btn-ink">Back to the homepage <ArrowRight width={18} height={18} /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}
