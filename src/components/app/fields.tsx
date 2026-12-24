"use client";

import { FieldError, Invalid } from "./ActionForm";
import { PasswordInput } from "@/components/ui/PasswordInput";

const base =
  "w-full rounded-[14px] border border-line bg-paper px-4 py-3 text-[0.95rem] text-ink placeholder:text-ink-soft/70 transition-colors hover:border-ink/30 focus:border-navy aria-[invalid=true]:border-danger";

type Common = { name: string; label: string; hint?: string; required?: boolean; className?: string; note?: string };

function Wrap({ name, label, hint, required, className = "", note, children }: Common & { children: React.ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={name} className="mb-1.5 block text-sm font-semibold">
        {label}
        {required ? <span className="text-danger" aria-hidden> *</span> : <span className="font-normal text-ink-soft"> ({note ?? "optional"})</span>}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-ink-soft">{hint}</p>}
      <FieldError name={name} />
    </div>
  );
}

export function Input({ name, label, hint, required, className, note, ...rest }: Common & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Wrap name={name} label={label} hint={hint} required={required} className={className} note={note}>
      <Invalid name={name}>
        {(a) =>
          rest.type === "password" ? (
            <PasswordInput id={name} name={name} required={required} className={base} {...a} {...rest} />
          ) : (
            <input id={name} name={name} required={required} className={base} {...a} {...rest} />
          )
        }
      </Invalid>
    </Wrap>
  );
}

export function Textarea({ name, label, hint, required, className, note, ...rest }: Common & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Wrap name={name} label={label} hint={hint} required={required} className={className} note={note}>
      <Invalid name={name}>{(a) => <textarea id={name} name={name} required={required} rows={4} className={base} {...a} {...rest} />}</Invalid>
    </Wrap>
  );
}

export function Select({ name, label, hint, required, className, options, placeholder = "Choose…", ...rest }: Common & React.SelectHTMLAttributes<HTMLSelectElement> & { options: readonly (string | { value: string; label: string })[]; placeholder?: string }) {
  return (
    <Wrap name={name} label={label} hint={hint} required={required} className={className}>
      <Invalid name={name}>
        {(a) => (
          <select id={name} name={name} required={required} className={`${base} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 fill=%22none%22 stroke=%22%23101c2c%22 stroke-width=%222%22><path d=%22m4 6 4 4 4-4%22/></svg>')] bg-[right_1rem_center] bg-no-repeat pr-10`} {...a} {...rest}>
            <option value="">{placeholder}</option>
            {options.map((o) => {
              const v = typeof o === "string" ? { value: o, label: o } : o;
              return <option key={v.value} value={v.value}>{v.label}</option>;
            })}
          </select>
        )}
      </Invalid>
    </Wrap>
  );
}

export function Checks({ name, label, options, required, hint, className = "", defaultValues = [], type = "checkbox" }: Common & { options: readonly (string | { value: string; label: string })[]; defaultValues?: string[]; type?: "checkbox" | "radio" }) {
  return (
    <fieldset className={className}>
      <legend className="mb-2 text-sm font-semibold">
        {label}
        {required ? <span className="text-danger" aria-hidden> *</span> : <span className="font-normal text-ink-soft"> (optional)</span>}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const v = typeof o === "string" ? { value: o, label: o } : o;
          return (
            <label key={v.value} className="relative cursor-pointer">
              <input type={type} name={name} value={v.value} defaultChecked={defaultValues.includes(v.value)} className="peer absolute inset-0 opacity-0" />
              <span className="inline-flex min-h-11 items-center rounded-full border border-line bg-paper px-4 text-sm font-medium transition-colors peer-checked:border-navy peer-checked:bg-navy peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy hover:border-ink/40">
                {v.label}
              </span>
            </label>
          );
        })}
      </div>
      {hint && <p className="mt-1.5 text-xs text-ink-soft">{hint}</p>}
      <FieldError name={name} />
    </fieldset>
  );
}

export function Toggle({ name, label, defaultChecked, hint }: { name: string; label: React.ReactNode; defaultChecked?: boolean; hint?: string }) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-5 shrink-0 accent-[var(--color-navy)]" />
        <span className="text-sm">{label}</span>
      </label>
      {hint && <p className="ml-8 mt-1 text-xs text-ink-soft">{hint}</p>}
      <FieldError name={name} />
    </div>
  );
}

/** On/off switches for service families and the services in each (Admin → Settings). Ticked = on. */
export function ServiceSwitches({ name, label, hint, groups }: { name: string; label: string; hint?: string; groups: { value: string; label: string; on: boolean; items: { value: string; label: string; on: boolean }[] }[] }) {
  const pill =
    "inline-flex min-h-10 items-center rounded-full border border-line bg-paper px-3.5 text-sm font-medium transition-colors peer-checked:border-navy peer-checked:bg-navy peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy hover:border-ink/40";
  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      {hint && <p className="mb-3 text-xs text-ink-soft">{hint}</p>}
      <div className="grid gap-3">
        {groups.map((g) => (
          <div key={g.value} className="rounded-[14px] border border-line p-3">
            <label className="relative inline-flex cursor-pointer">
              <input type="checkbox" name={name} value={g.value} defaultChecked={g.on} aria-label={`${g.label} (whole family)`} className="peer absolute inset-0 opacity-0" />
              <span className={`${pill} font-semibold`}>{g.label}</span>
            </label>
            <div className="mt-2 flex flex-wrap gap-1.5 pl-3">
              {g.items.map((it) => (
                <label key={it.value} className="relative cursor-pointer">
                  <input type="checkbox" name={name} value={it.value} defaultChecked={it.on} className="peer absolute inset-0 opacity-0" />
                  <span className={`${pill} min-h-9 text-[0.8rem]`}>{it.label}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-soft">Dark = on. A service only shows when its family is on too.</p>
    </fieldset>
  );
}
