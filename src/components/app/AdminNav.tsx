"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

type Item = { href: string; label: string };
export type NavGroup = { label: string; items: Item[] };

const isActive = (path: string, href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));

/**
 * Admin sidebar. Sections stay folded to keep the menu calm: a section opens
 * while the pointer rests on it, when it has keyboard focus, when its heading
 * is clicked or tapped (stays open), and always for the page you are on.
 */
export function AdminNav({ top, groups, footer }: { top: Item[]; groups: NavGroup[]; footer: React.ReactNode }) {
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pinned, setPinned] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  const link = (i: Item, nested = false) => {
    const active = isActive(path, i.href);
    return (
      <Link
        key={i.href}
        href={i.href}
        aria-current={active ? "page" : undefined}
        onClick={() => setMenuOpen(false)}
        className={`flex min-h-10 items-center rounded-[12px] px-3 text-sm font-medium ${nested ? "pl-5" : ""} ${active ? "bg-navy text-paper" : "hover:bg-mist"}`}
      >
        {i.label}
      </Link>
    );
  };

  return (
    <nav aria-label="Admin" className="px-3 pb-4">
      <button
        type="button"
        className="mb-2 flex min-h-11 w-full items-center justify-between rounded-[12px] bg-mist px-3 text-sm font-semibold lg:hidden"
        aria-expanded={menuOpen}
        aria-controls="admin-menu"
        onClick={() => setMenuOpen((v) => !v)}
      >
        Menu <Chevron open={menuOpen} />
      </button>

      <div id="admin-menu" className={`${menuOpen ? "block" : "hidden"} lg:block`}>
        <ul className="mb-2 grid gap-0.5">{top.map((i) => <li key={i.href}>{link(i)}</li>)}</ul>

        <ul className="grid gap-0.5">
          {groups.map((g) => {
            const hasActive = g.items.some((i) => isActive(path, i.href));
            const open = hasActive || pinned === g.label || hovered === g.label;
            const id = `admin-group-${g.label.toLowerCase().replace(/\W+/g, "-")}`;
            return (
              <li
                key={g.label}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(g.label)}
                onPointerLeave={(e) => e.pointerType === "mouse" && setHovered((h) => (h === g.label ? null : h))}
                onFocus={() => setHovered(g.label)}
                onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setHovered((h) => (h === g.label ? null : h))}
              >
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={id}
                  onClick={() => setPinned((p) => (p === g.label ? null : g.label))}
                  className={`flex min-h-10 w-full items-center justify-between rounded-[12px] px-3 text-left text-sm font-semibold ${hasActive ? "text-ink" : "text-ink-soft"} hover:bg-mist hover:text-ink`}
                >
                  <span>{g.label}</span>
                  <span className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-ink-soft">{g.items.length}</span>
                    <Chevron open={open} />
                  </span>
                </button>
                <div id={id} className={`grid transition-[grid-template-rows] duration-200 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                  <ul className="min-h-0 overflow-hidden" inert={!open}>
                    {g.items.map((i) => <li key={i.href} className="pt-0.5">{link(i, true)}</li>)}
                  </ul>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 border-t border-line pt-3">{footer}</div>
      </div>
    </nav>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}>
      <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
