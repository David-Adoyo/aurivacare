"use client";

import { useState } from "react";
import { Eye, EyeOff } from "./icons";

/** A password box with an eye button that shows or hides what was typed. */
export function PasswordInput({ className = "", ...rest }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input {...rest} type={shown ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} className={`${className} pr-12`} />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        title={shown ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-[14px] text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-navy"
      >
        {shown ? <EyeOff width={20} height={20} /> : <Eye width={20} height={20} />}
      </button>
    </div>
  );
}
