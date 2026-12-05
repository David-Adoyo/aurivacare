"use client";
import { FieldError, Invalid } from "@/components/app/ActionForm";

/** Compact number cell for the pricing tables, with its own error message. */
export function Num({ name, label, value, step = "any", className = "", disabled }: { name: string; label: string; value: number | string; step?: string; className?: string; disabled?: boolean }) {
  return (
    <div className={className}>
      <Invalid name={name}>
        {(a) => (
          <input
            id={name}
            name={name}
            aria-label={label}
            defaultValue={value}
            inputMode="decimal"
            step={step}
            disabled={disabled}
            className="min-h-10 w-full min-w-[4.5rem] rounded-[10px] border border-line bg-paper px-2.5 text-sm tabular-nums aria-[invalid=true]:border-danger disabled:bg-mist"
            {...a}
          />
        )}
      </Invalid>
      <FieldError name={name} />
    </div>
  );
}
