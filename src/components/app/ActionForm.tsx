"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/action";

const Ctx = createContext<ActionState>(null);
export const useFormResult = () => useContext(Ctx);
export const FormResultProvider = Ctx.Provider;

/**
 * Progressive-enhancement form bound to a server action. Field errors are
 * read by <FieldError name> anywhere inside; the summary is announced to
 * screen readers and receives focus on failure.
 */
/** Pending state for forms submitted through submitKeepingValues. */
export const PendingCtx = createContext(false);

/**
 * Submit handler that runs the action WITHOUT React's automatic form reset,
 * so multi-round flows (inline OTP, server validation) keep what was typed.
 * The submitter's name/value (e.g. decision=approve) is included.
 */
export function submitKeepingValues(run: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => run(fd));
  };
}

export function ActionForm({
  action,
  children,
  className = "",
  resetOnSuccess = false,
  encType,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  encType?: "multipart/form-data";
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!state) return;
    if (state.ok && resetOnSuccess) formRef.current?.reset();
    if (!state.ok && state.errors) {
      const first = Object.keys(state.errors)[0];
      const el = formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`);
      if (el) el.focus();
      else summaryRef.current?.focus();
    }
  }, [state, resetOnSuccess]);
  return (
    <Ctx.Provider value={state}>
      <PendingCtx.Provider value={pending}>
      <form ref={formRef} onSubmit={submitKeepingValues(formAction)} className={className} encType={encType} noValidate>
        <div ref={summaryRef} tabIndex={-1} aria-live="polite" className="outline-none empty:hidden">
          {state?.message && (
            <p
              role={state.ok ? "status" : "alert"}
              className={`mb-5 rounded-[14px] px-4 py-3 text-sm font-medium ${state.ok ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}
            >
              {state.message}
            </p>
          )}
        </div>
        {children}
      </form>
      </PendingCtx.Provider>
    </Ctx.Provider>
  );
}

export function FieldError({ name }: { name: string }) {
  const s = useFormResult();
  const msg = s?.errors?.[name];
  if (!msg) return null;
  return (
    <p id={`${name}-error`} className="mt-1.5 text-sm font-medium text-danger">
      {msg}
    </p>
  );
}

export function SubmitButton({ children, className = "btn btn-ink", pendingLabel = "Working…", name, value }: { children: React.ReactNode; className?: string; pendingLabel?: string; name?: string; value?: string }) {
  const fromStatus = useFormStatus().pending;
  const pending = useContext(PendingCtx) || fromStatus;
  return (
    <button type="submit" className={className} disabled={pending} aria-disabled={pending} name={name} value={value}>
      {pending ? pendingLabel : children}
    </button>
  );
}

/** Wrapper that wires aria-invalid / aria-describedby from the form result. */
export function Invalid({ name, children }: { name: string; children: (p: { "aria-invalid"?: boolean; "aria-describedby"?: string }) => React.ReactNode }) {
  const s = useFormResult();
  const bad = !!s?.errors?.[name];
  return <>{children(bad ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {})}</>;
}
