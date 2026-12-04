"use client";

import { useEffect, useRef } from "react";

const items = [
  { title: "Identity-checked people", line: "Every cleaner's identity is verified before their first job." },
  { title: "Trained in method", line: "One way of working, room by room, surface by surface." },
  { title: "Verified partner companies", line: "Registration and KRA PIN checked before any work is offered." },
  { title: "Safe chemicals, lawful disposal", line: "Hazardous work goes only to licensed specialists." },
];

/**
 * Stacked circles that fill lime as each one crosses the middle of the
 * viewport. Without JS (or with reduced motion) every circle is lime.
 */
export function StandardsCircles() {
  const ref = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.dataset.js = "on";
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          // lime while crossing the centre band, and stays lime once passed (progress fill)
          const passed = !!e.rootBounds && e.boundingClientRect.top < e.rootBounds.top;
          (e.target as HTMLElement).dataset.on = e.isIntersecting || passed ? "1" : "0";
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    root.querySelectorAll("li").forEach((li) => io.observe(li));
    return () => io.disconnect();
  }, []);

  return (
    <ol ref={ref} className="group/circles relative mx-auto flex w-full max-w-[400px] flex-col items-center">
      {items.map((it, i) => (
        <li
          key={it.title}
          data-on="0"
          className="relative -mt-3 grid aspect-square w-full place-items-center rounded-full bg-lime p-[14%] text-center transition-[background-color,transform] duration-700 ease-[var(--ease-out-soft)] first:mt-0 group-data-[js=on]/circles:bg-sage-soft group-data-[js=on]/circles:scale-[0.97] group-data-[js=on]/circles:data-[on=1]:scale-100 group-data-[js=on]/circles:data-[on=1]:bg-lime"
        >
          <div>
            <span className="label text-ink-soft">0{i + 1}</span>
            <p className="display mt-2 text-[clamp(1.35rem,1rem+1.2vw,1.85rem)] leading-[1.1]">{it.title}</p>
            <p className="mx-auto mt-3 max-w-[22ch] text-[0.85rem] leading-snug text-ink-soft">{it.line}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
