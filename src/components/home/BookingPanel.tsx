"use client";

import Link from "next/link";
import { useId, useMemo, useRef, useState } from "react";
import { families, kenyaAreas, popular, propertyTypes } from "@/config/services";
import { ArrowRight, Calendar, Home, Pin, Search } from "@/components/ui/icons";

type Option = { value: string; label: string; group?: string; quoteOnly?: boolean; family?: string };

const serviceOptions: Option[] = families.flatMap((f) =>
  f.services.map((s) => ({ value: s.slug, label: s.name, group: f.name, quoteOnly: s.quoteOnly, family: f.slug })),
);
const popularSlugs = new Set(popular.map((p) => p.slug));

function matchServices(q: string, off: string[]): Option[] {
  const t = q.trim().toLowerCase();
  if (!t) return serviceOptions.filter((o) => popularSlugs.has(o.value) && !off.includes(o.family ?? "") && !off.includes(o.value));
  const scored: [number, Option][] = [];
  for (const f of families) {
    if (off.includes(f.slug)) continue;
    for (const s of f.services) {
      if (off.includes(s.slug)) continue;
      const hay = [s.name, f.name, ...(s.keywords ?? [])].map((x) => x.toLowerCase());
      let score = 0;
      if (s.name.toLowerCase().startsWith(t)) score = 3;
      else if (hay.some((h) => h.startsWith(t))) score = 2;
      else if (hay.some((h) => h.includes(t))) score = 1;
      if (score) scored.push([score, { value: s.slug, label: s.name, group: f.name, quoteOnly: s.quoteOnly }]);
    }
  }
  return scored.sort((a, b) => b[0] - a[0]).map(([, o]) => o).slice(0, 8);
}

function matchAreas(q: string): Option[] {
  const t = q.trim().toLowerCase();
  const list = t ? kenyaAreas.filter((a) => a.toLowerCase().includes(t)) : kenyaAreas.slice(0, 8);
  return list.slice(0, 7).map((a) => ({ value: a, label: a }));
}

export function BookingPanel({ bookable, areas, leadDays, preview, off = [] }: { bookable: string[]; areas: string[]; leadDays: number; preview: boolean; off?: string[] }) {
  const [service, setService] = useState<Option | null>(null);
  const [serviceText, setServiceText] = useState("");
  const [area, setArea] = useState("");
  const [areaPicked, setAreaPicked] = useState(false);
  const [minDate, setMinDate] = useState<string | undefined>();
  const [flexible, setFlexible] = useState(false);
  const [notify, setNotify] = useState<"idle" | "saved">("idle");

  // Minimum date = today + {{LEAD_TIME_DAYS}}, computed on first interaction
  // (never during prerender). The server re-validates in Phase 3.
  const ensureMinDate = () => {
    if (minDate) return;
    const lead = leadDays;
    const d = new Date();
    d.setDate(d.getDate() + lead);
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    setMinDate(local.toISOString().slice(0, 10));
  };

  const covered = areas;
  const coverageKnown = covered.length > 0;
  const outOfArea =
    coverageKnown && areaPicked && area.trim() !== "" && !covered.some((a) => a.toLowerCase() === area.trim().toLowerCase());

  const action = service && !service.quoteOnly && bookable.includes(service.value) ? "/book" : "/quote";

  return (
    <form
      action={action}
      method="get"
      className="relative rounded-[28px] bg-paper p-3 text-ink shadow-[var(--shadow-lift)] sm:p-4"
      aria-label="Start a booking or quote"
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <Combobox
          className="sm:col-span-2"
          label="What needs cleaning?"
          placeholder="Deep clean, sofa, after builders…"
          icon={<Search width={18} height={18} />}
          value={serviceText}
          onText={(t) => {
            setServiceText(t);
            setService(null);
          }}
          onPick={(o) => {
            setService(o);
            setServiceText(o.label);
          }}
          getOptions={(q: string) => matchServices(q, off)}
          emptyHint="No exact match. We'll still take it: describe it and continue."
          headerHint={serviceText ? undefined : "Popular"}
        />
        <input type="hidden" name="service" value={service?.value ?? ""} />
        {!service && serviceText && <input type="hidden" name="q" value={serviceText} />}

        <Combobox
          label="Where?"
          name="area"
          placeholder="Estate or area"
          icon={<Pin width={18} height={18} />}
          value={area}
          onText={(t) => {
            setArea(t);
            setAreaPicked(false);
          }}
          onPick={(o) => {
            setArea(o.value);
            setAreaPicked(true);
          }}
          onBlurCommit={() => setAreaPicked(true)}
          getOptions={matchAreas}
          emptyHint="Type your estate or area in Kenya."
        />

        <div className="group relative rounded-[20px] bg-mist px-4 pb-2.5 pt-2 transition-colors focus-within:bg-paper focus-within:ring-2 focus-within:ring-navy">
          <label htmlFor="when" className="flex items-center gap-1.5 text-[0.72rem] font-semibold text-ink-soft">
            <Calendar width={14} height={14} /> When?
          </label>
          <div className="flex items-center gap-2">
            <input
              id="when"
              name="date"
              type="date"
              min={minDate}
              onFocus={ensureMinDate}
              onPointerDown={ensureMinDate}
              disabled={flexible}
              className="h-8 w-full min-w-0 bg-transparent text-[0.95rem] font-medium outline-none focus-visible:outline-none disabled:opacity-40"
            />
            <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[0.78rem] font-semibold">
              <input
                type="checkbox"
                name="flexible"
                value="1"
                checked={flexible}
                onChange={(e) => setFlexible(e.target.checked)}
                className="size-4 accent-navy"
              />
              Flexible
            </label>
          </div>
        </div>

        <div className="relative rounded-[20px] bg-mist px-4 pb-2.5 pt-2 transition-colors focus-within:bg-paper focus-within:ring-2 focus-within:ring-navy sm:col-span-2">
          <label htmlFor="ptype" className="flex items-center gap-1.5 text-[0.72rem] font-semibold text-ink-soft">
            <Home width={14} height={14} /> Property type
          </label>
          <select
            id="ptype"
            name="property"
            defaultValue=""
            className="h-8 w-full appearance-none bg-transparent text-[0.95rem] font-medium outline-none focus-visible:outline-none"
          >
            <option value="" disabled>
              Choose a property type
            </option>
            {propertyTypes.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <span aria-hidden className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft">▾</span>
        </div>
      </div>

      {/* Coverage feedback */}
      <div aria-live="polite" className="px-2">
        {outOfArea && (
          <div className="mt-3 rounded-[20px] bg-lime-soft p-4">
            <p className="text-sm font-semibold">
              We&rsquo;re not in {area.trim()} yet. Leave your number and we&rsquo;ll tell you when we are.
            </p>
            {notify === "saved" ? (
              <p className="mt-2 text-sm">
                Thanks. {preview && <em className="opacity-70">(Preview only: out-of-area leads are stored from Phase 3.)</em>}
              </p>
            ) : (
              <div className="mt-2 flex gap-2">
                <label htmlFor="ooa-phone" className="sr-only">Phone number</label>
                <input
                  id="ooa-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="07XX XXX XXX"
                  className="h-11 min-w-0 flex-1 rounded-full bg-paper px-4 text-sm outline-none ring-1 ring-line focus:ring-2 focus:ring-navy"
                />
                <button type="button" onClick={() => setNotify("saved")} className="btn btn-ink !min-h-11 text-sm">
                  Notify me
                </button>
              </div>
            )}
          </div>
        )}
        {!coverageKnown && preview && area && (
          <p className="mt-2 text-[0.75rem] text-ink-soft">
            Coverage check is off until <code className="rounded bg-mist px-1">{"{{SERVICE_AREAS}}"}</code> is set.
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <button type="submit" className="btn btn-lime h-14 w-full justify-between !px-6 text-base sm:flex-1">
          Find a Cleaning Service <ArrowRight />
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 pb-1 pt-3">
        <Link href="/quote" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline">
          Request a Project Quote <ArrowRight width={14} height={14} />
        </Link>
        <span className="text-[0.75rem] text-ink-soft">No account needed to start.</span>
      </div>
    </form>
  );
}

/* ───────────────────────── Accessible combobox ───────────────────────── */

function Combobox({
  label,
  name,
  placeholder,
  icon,
  value,
  onText,
  onPick,
  onBlurCommit,
  getOptions,
  emptyHint,
  headerHint,
  className = "",
}: {
  label: string;
  name?: string;
  placeholder: string;
  icon: React.ReactNode;
  value: string;
  onText: (t: string) => void;
  onPick: (o: Option) => void;
  onBlurCommit?: () => void;
  getOptions: (q: string) => Option[];
  emptyHint: string;
  headerHint?: string;
  className?: string;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const options = useMemo(() => getOptions(value), [getOptions, value]);
  const wrap = useRef<HTMLDivElement>(null);

  const pick = (o: Option) => {
    onPick(o);
    setOpen(false);
  };

  return (
    <div
      ref={wrap}
      className={`relative rounded-[20px] bg-mist px-4 pb-2.5 pt-2 transition-colors focus-within:bg-paper focus-within:ring-2 focus-within:ring-navy ${className}`}
      onBlur={(e) => {
        if (!wrap.current?.contains(e.relatedTarget as Node)) {
          setOpen(false);
          onBlurCommit?.();
        }
      }}
    >
      <label htmlFor={id} className="flex items-center gap-1.5 text-[0.72rem] font-semibold text-ink-soft">
        {icon} {label}
      </label>
      <input
        id={id}
        name={name}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onText(e.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, options.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && open && active >= 0) {
            e.preventDefault();
            pick(options[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className="h-8 w-full bg-transparent text-[0.95rem] font-medium outline-none focus-visible:outline-none placeholder:font-normal placeholder:text-ink-soft/70"
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-72 overflow-y-auto rounded-[20px] bg-paper p-1.5 shadow-[var(--shadow-lift)] ring-1 ring-line"
        >
          {headerHint && <li role="presentation" className="label px-3 pb-1 pt-2 text-ink-soft">{headerHint}</li>}
          {options.length === 0 && <li role="presentation" className="px-3 py-3 text-sm text-ink-soft">{emptyHint}</li>}
          {options.map((o, i) => {
            const showGroup = !headerHint && !!o.group && (i === 0 || options[i - 1].group !== o.group);
            return (
              <li key={`${o.group}-${o.value}`} role="presentation">
                {showGroup && <p className="label px-3 pb-1 pt-2.5 text-ink-soft">{o.group}</p>}
                <div
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  tabIndex={-1}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(o)}
                  onMouseEnter={() => setActive(i)}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-[14px] px-3 text-[0.92rem] ${
                    i === active ? "bg-lime" : ""
                  }`}
                >
                  <span>{o.label}</span>
                  {o.quoteOnly && <span className="text-[0.68rem] font-semibold uppercase tracking-wider text-ink-soft">Quote</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
