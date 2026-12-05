"use client";

import { useActionState, useRef, useState } from "react";
import type { z } from "zod";
import { FormResultProvider, submitKeepingValues } from "./ActionForm";
import type { ActionState } from "@/lib/action";
import { fieldErrors, formToObject } from "@/lib/schemas";
import { ArrowRight } from "@/components/ui/icons";

export type Step = { title: string; fields: string[]; render: (summary: Record<string, unknown>) => React.ReactNode };

/**
 * Multi-step form over ONE <form>: every step stays in the DOM (hidden steps
 * still submit), each step is validated client-side with the shared Zod schema
 * and the server re-validates everything.
 */
export function StepForm({
  steps,
  schema,
  arrays = [],
  action,
  submitLabel,
  codeStep,
}: {
  steps: Step[];
  schema: z.ZodType;
  arrays?: string[];
  action: (p: ActionState, fd: FormData) => Promise<ActionState>;
  submitLabel: string;
  codeStep?: (state: ActionState) => React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [i, setI] = useState(0);
  const [local, setLocal] = useState<ActionState>(null);
  const [summary, setSummary] = useState<Record<string, unknown>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const headRef = useRef<HTMLHeadingElement>(null);

  // Server errors on earlier steps send the user back to that step.
  const [seen, setSeen] = useState<ActionState>(null);
  if (state !== seen) {
    setSeen(state);
    setLocal(null);
    if (state?.errors) {
      const k = Object.keys(state.errors)[0];
      const at = steps.findIndex((s) => s.fields.includes(k));
      if (at >= 0 && at !== i) setI(at);
    }
  }

  const go = (to: number) => {
    setI(to);
    requestAnimationFrame(() => headRef.current?.focus());
  };

  const next = () => {
    const form = formRef.current!;
    const obj = formToObject(new FormData(form), arrays);
    const r = schema.safeParse(obj);
    const errs = r.success ? {} : Object.fromEntries(Object.entries(fieldErrors(r.error)).filter(([k]) => steps[i].fields.includes(k)));
    if (Object.keys(errs).length) {
      setLocal({ ok: false, errors: errs, message: "Please check the highlighted fields." });
      const el = form.querySelector<HTMLElement>(`[name="${Object.keys(errs)[0]}"]`);
      el?.focus();
      return;
    }
    setLocal(null);
    setSummary(obj);
    go(i + 1);
  };

  const shown = local ?? state;
  const last = i === steps.length - 1;
  return (
    <FormResultProvider value={shown}>
      <form ref={formRef} onSubmit={submitKeepingValues(formAction)} noValidate className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <ol className="flex gap-2 overflow-x-auto lg:flex-col lg:gap-1" aria-label="Steps">
          {steps.map((s, n) => (
            <li key={s.title} className="shrink-0">
              <button
                type="button"
                onClick={() => n < i && go(n)}
                disabled={n > i}
                aria-current={n === i ? "step" : undefined}
                className={`flex min-h-11 w-full items-center gap-3 rounded-full px-3 pr-4 text-left text-sm font-semibold transition-colors lg:rounded-[14px] ${
                  n === i ? "bg-navy text-paper" : n < i ? "hover:bg-mist" : "text-ink-soft"
                }`}
              >
                <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs ${n === i ? "bg-lime text-ink" : n < i ? "bg-lime-soft" : "bg-mist"}`}>{n < i ? "✓" : n + 1}</span>
                {s.title}
              </button>
            </li>
          ))}
        </ol>
        <div className="rounded-[28px] bg-paper p-5 ring-1 ring-line sm:p-8">
          <p className="label text-ink-soft">
            Step {i + 1} of {steps.length}
          </p>
          <h2 ref={headRef} tabIndex={-1} className="display mt-2 text-[1.9rem] leading-tight outline-none">
            {steps[i].title}
          </h2>
          <div aria-live="polite" className="empty:hidden">
            {shown?.message && (
              <p role={shown.ok ? "status" : "alert"} className={`mt-5 rounded-[14px] px-4 py-3 text-sm font-medium ${shown.ok ? "bg-success-soft text-success" : shown.data?.needCode ? "bg-sky/30 text-navy" : "bg-danger-soft text-danger"}`}>
                {shown.message}
              </p>
            )}
          </div>
          {steps.map((s, n) => (
            <div key={s.title} hidden={n !== i} className="mt-6 grid gap-5">
              {s.render(summary)}
            </div>
          ))}
          {last && codeStep?.(state)}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6">
            {i > 0 ? (
              <button type="button" onClick={() => go(i - 1)} className="btn btn-ghost">
                Back
              </button>
            ) : (
              <span />
            )}
            {last ? (
              <button key="submit" type="submit" className="btn btn-lime" disabled={pending}>
                {pending ? "Sending…" : state?.data?.needCode ? "Verify and submit" : submitLabel} <ArrowRight width={18} height={18} />
              </button>
            ) : (
              <button key="next" type="button" onClick={next} className="btn btn-ink">
                Continue <ArrowRight width={18} height={18} />
              </button>
            )}
          </div>
        </div>
      </form>
    </FormResultProvider>
  );
}

export function CodeField({ state }: { state: ActionState }) {
  const d = state?.data as { needCode?: boolean; sandboxCode?: string } | undefined;
  if (!d?.needCode) return null;
  const err = state?.errors?.code;
  return (
    <div className="mt-6 rounded-[20px] bg-mist p-5">
      <label htmlFor="code" className="block text-sm font-semibold">Verification code</label>
      <input
        id="code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        autoFocus
        aria-invalid={!!err}
        aria-describedby={err ? "code-error" : undefined}
        className="mt-1.5 w-full max-w-[220px] rounded-[14px] border border-line bg-paper px-4 py-3 text-center font-mono text-xl tracking-[0.4em]"
      />
      {err && <p id="code-error" className="mt-1.5 text-sm font-medium text-danger">{err}</p>}
      {d.sandboxCode && (
        <p className="mt-3 text-sm">
          <span className="font-semibold">Sandbox:</span> no SMS provider connected. Your code is <code className="font-mono font-bold">{d.sandboxCode}</code>.
        </p>
      )}
    </div>
  );
}
