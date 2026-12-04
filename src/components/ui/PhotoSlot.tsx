import Image from "next/image";
import { images } from "@/config/images";
import { isProduction } from "@/config/business";

const tones = {
  navy:
    "radial-gradient(120% 90% at 78% 8%, rgb(244 245 132 / 0.20), transparent 46%), radial-gradient(90% 70% at 10% 100%, rgb(10 18 30 / 0.95), transparent 70%), linear-gradient(135deg, #1e2b3e 0%, #101c2c 45%, #0a121e 100%)",
  sage:
    "radial-gradient(110% 80% at 80% 0%, rgb(255 255 255 / 0.7), transparent 50%), linear-gradient(160deg, #e9eadf 0%, #d3d5c5 60%, #c4c7b4 100%)",
  stone:
    "radial-gradient(110% 80% at 15% 0%, rgb(255 255 255 / 0.75), transparent 50%), linear-gradient(200deg, #efede6 0%, #dedbd0 60%, #cfcbbd 100%)",
  mist:
    "radial-gradient(100% 80% at 70% 10%, rgb(255 255 255 / 0.9), transparent 55%), linear-gradient(180deg, #f1f2ec 0%, #e1e3d8 100%)",
} as const;

/**
 * An image slot from config/images.ts. Without a `src`, renders an
 * art-directed tonal placeholder with soft "window light", labelled with the
 * shot brief in non-production builds.
 */
export function PhotoSlot({
  slot,
  priority = false,
  sizes = "100vw",
  className = "",
  showLabel = true,
  labelClassName = "left-4 bottom-4",
}: {
  slot: string;
  priority?: boolean;
  sizes?: string;
  className?: string;
  showLabel?: boolean;
  labelClassName?: string;
}) {
  const img = images[slot];
  if (!img) return null;

  if (img.src) {
    return (
      <div className={`absolute inset-0 ${className}`}>
        <Image
          src={img.src}
          alt={img.alt}
          fill
          priority={priority}
          fetchPriority={priority ? "high" : undefined}
          sizes={sizes}
          quality={72}
          className="object-cover"
          style={{ objectPosition: img.position ?? "center" }}
        />
        {img.aiGenerated && showLabel && !isProduction && (
          <span className={`absolute z-10 rounded-full bg-black/35 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-white/80 backdrop-blur ${labelClassName}`}>
            AI placeholder · replace before launch
          </span>
        )}
      </div>
    );
  }

  const dark = img.tone === "navy";
  return (
    <div
      role="img"
      aria-label={`Placeholder image: ${img.alt}`}
      className={`grain absolute inset-0 overflow-hidden ${className}`}
      style={{ background: tones[img.tone] }}
    >
      {/* window-light beams */}
      <span
        aria-hidden
        className="absolute -top-1/4 right-[8%] h-[150%] w-[38%] rotate-[18deg] blur-2xl"
        style={{ background: dark ? "linear-gradient(180deg, rgb(244 245 132 / 0.10), transparent 75%)" : "linear-gradient(180deg, rgb(255 255 255 / 0.65), transparent 80%)" }}
      />
      <span
        aria-hidden
        className="absolute -top-1/4 right-[34%] h-[150%] w-[14%] rotate-[18deg] blur-xl"
        style={{ background: dark ? "linear-gradient(180deg, rgb(255 255 255 / 0.06), transparent 70%)" : "linear-gradient(180deg, rgb(255 255 255 / 0.5), transparent 80%)" }}
      />
      {showLabel && !isProduction && (
        <span
          className={`absolute z-10 max-w-[80%] rounded-full px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase ${labelClassName} ${
            dark ? "bg-black/25 text-white/75" : "bg-white/60 text-ink/60"
          }`}
        >
          Photo placeholder · {img.brief}
        </span>
      )}
    </div>
  );
}
