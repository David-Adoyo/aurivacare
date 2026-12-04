"use client";
import { useEffect } from "react";

/**
 * Adds .is-in to [data-reveal] elements as they enter the viewport.
 * The root layout persists across client navigations and pages stream in,
 * so new [data-reveal] elements are picked up with a MutationObserver
 * instead of a one-off scan at mount (otherwise they would stay hidden).
 */
export function RevealObserver() {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || !("MutationObserver" in window)) return;
    const root = document.documentElement;
    root.classList.add("reveal-ready");

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );

    const track = (el: HTMLElement) => {
      if (el.classList.contains("is-in") || el.dataset.revealTracked) return;
      el.dataset.revealTracked = "1";
      // Anything already on (or above) the screen shows immediately.
      if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add("is-in");
      else io.observe(el);
    };
    const scan = (node: ParentNode) => {
      if (node instanceof HTMLElement && node.matches("[data-reveal]")) track(node);
      node.querySelectorAll?.<HTMLElement>("[data-reveal]").forEach(track);
    };

    scan(document);
    const mo = new MutationObserver((muts) => {
      for (const m of muts) m.addedNodes.forEach((n) => n instanceof HTMLElement && scan(n));
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      mo.disconnect();
      io.disconnect();
      root.classList.remove("reveal-ready");
    };
  }, []);
  return null;
}
