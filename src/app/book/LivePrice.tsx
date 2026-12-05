"use client";
import { useEffect, useRef, useState } from "react";
import { priceJob, type Condition, type PriceResult, type PricingConfig } from "@/lib/pricing";
import { PriceBreakdown } from "@/components/app/PriceBreakdown";

const n = (v: FormDataEntryValue | null) => (v == null || v === "" ? null : Number(v));

/** Recalculates the price as the customer fills the booking form. The server recalculates on submit. */
export function LivePrice({ config, compact = false }: { config: PricingConfig; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [p, setP] = useState<PriceResult | null>(null);
  const [slug, setSlug] = useState("");
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const run = () => {
      const fd = new FormData(form);
      const s = String(fd.get("serviceSlug") ?? "");
      setSlug(s);
      setP(
        s
          ? priceJob(config, {
              serviceSlug: s,
              propertyType: String(fd.get("propertyType") ?? ""),
              bedrooms: n(fd.get("bedrooms")),
              bathrooms: n(fd.get("bathrooms")),
              sizeSqm: n(fd.get("sizeSqm")),
              seats: n(fd.get("seats")),
              condition: (String(fd.get("condition") || "normal") as Condition),
              empty: fd.get("empty") === "on",
              addons: fd.getAll("addons").map(String),
              area: String(fd.get("area") ?? ""),
              date: fd.get("flexible") === "on" ? null : String(fd.get("date") ?? ""),
            })
          : null,
      );
    };
    run();
    form.addEventListener("input", run);
    form.addEventListener("change", run);
    return () => {
      form.removeEventListener("input", run);
      form.removeEventListener("change", run);
    };
  }, [config]);

  return (
    <div ref={ref} aria-live="polite" className="rounded-[20px] bg-navy p-5 text-paper on-dark">
      <p className="label text-lime">Your price</p>
      {!slug ? (
        <p className="mt-2 text-sm text-paper/80">Choose a service to see your price.</p>
      ) : !p ? (
        <p className="mt-2 text-sm text-paper/80">This service is priced by our team after you book.</p>
      ) : (
        <>
          <p className="display mt-1 text-[2.2rem] leading-none">KES {p.totalKes.toLocaleString("en-KE")}</p>
          <p className="mt-2 text-sm text-paper/80">
            {p.review.length === 0
              ? "Confirmed instantly when you book. Nothing is charged until you accept it."
              : "Estimate: our team checks it before you pay, because of: " + p.review.join("; ").toLowerCase() + "."}
          </p>
          {!compact && <div className="mt-4"><PriceBreakdown p={p} dark showReview={false} /></div>}
        </>
      )}
    </div>
  );
}
