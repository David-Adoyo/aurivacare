"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { requestCode, staffMfa, staffPassword, verifyCode } from "@/server/actions/auth";
import type { ActionState } from "@/lib/action";
import { ArrowRight } from "@/components/ui/icons";

const input =
  "w-full rounded-[14px] border border-line bg-paper px-4 py-3.5 text-[1rem] text-ink placeholder:text-ink-soft/70 hover:border-ink/30 focus:border-navy aria-[invalid=true]:border-danger";

function Msg({ s }: { s: ActionState }) {
  if (!s?.message) return null;
  return (
    <p role="alert" className="mb-4 rounded-[14px] bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
      {s.message}
    </p>
  );
}

function Sandbox({ code }: { code?: unknown }) {
  if (!code) return null;
  return (
    <p role="note" className="mt-4 rounded-[14px] border border-dashed border-navy/40 bg-sky/20 px-4 py-3 text-sm">
      <span className="font-semibold">Sandbox:</span> no SMS or email provider is connected, so your code is shown here:{" "}
      <code className="rounded bg-paper px-1.5 py-0.5 font-mono text-base font-bold tracking-[0.2em]">{String(code)}</code>
    </p>
  );
}

function CodeStep({ action, state, target, as, next, label }: { action: (fd: FormData) => void; state: ActionState; target: string; as: string; next: string; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const err = state?.errors?.code;
  return (
    <form action={action} noValidate>
      <Msg s={state} />
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="as" value={as} />
      <input type="hidden" name="next" value={next} />
      <label htmlFor="code" className="mb-1.5 block text-sm font-semibold">{label}</label>
      <input
        ref={ref}
        id="code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        placeholder="••••••"
        aria-invalid={!!err}
        aria-describedby={err ? "code-error" : "code-hint"}
        className={`${input} text-center font-mono text-2xl tracking-[0.5em]`}
      />
      {err ? <p id="code-error" className="mt-1.5 text-sm font-medium text-danger">{err}</p> : <p id="code-hint" className="mt-1.5 text-xs text-ink-soft">Sent to {target}. It expires in 10 minutes.</p>}
      <button className="btn btn-ink mt-6 w-full justify-between">Verify and continue <ArrowRight width={18} height={18} /></button>
    </form>
  );
}

export function PortalLogin({ as, next }: { as: string; next: string }) {
  const [req, reqAction, reqPending] = useActionState(requestCode, null);
  const [ver, verAction] = useActionState(verifyCode, null);
  const data = (ver?.data ?? req?.data) as { step?: string; target?: string; sandboxCode?: string } | undefined;
  if (req?.ok && data?.step === "verify" && data.target) {
    return (
      <div>
        <CodeStep action={verAction} state={ver} target={data.target} as={as} next={next} label="Enter your 6-digit code" />
        <Sandbox code={(req.data as { sandboxCode?: string }).sandboxCode} />
        <form action={reqAction} className="mt-4 text-center">
          <input type="hidden" name="target" value={data.target} />
          <button className="text-sm font-semibold underline underline-offset-4" disabled={reqPending}>Send a new code</button>
        </form>
      </div>
    );
  }
  const err = req?.errors?.target;
  return (
    <form action={reqAction} noValidate>
      <Msg s={req} />
      <label htmlFor="target" className="mb-1.5 block text-sm font-semibold">Phone number or email</label>
      <input id="target" name="target" autoComplete="tel" placeholder="0712 345 678" aria-invalid={!!err} aria-describedby={err ? "target-error" : undefined} className={input} />
      {err && <p id="target-error" className="mt-1.5 text-sm font-medium text-danger">{err}</p>}
      <button className="btn btn-ink mt-6 w-full justify-between" disabled={reqPending}>
        {reqPending ? "Sending…" : "Send me a code"} <ArrowRight width={18} height={18} />
      </button>
      <p className="mt-4 text-xs text-ink-soft">
        No password needed. New here? We create your account when you verify. See our <Link className="underline" href="/legal/privacy">privacy notice</Link>.
      </p>
    </form>
  );
}

export function StaffLogin({ next }: { next: string }) {
  const [pw, pwAction, pending] = useActionState(staffPassword, null);
  const [mfa, mfaAction] = useActionState(staffMfa, null);
  const data = (mfa?.data ?? pw?.data) as { step?: string; target?: string } | undefined;
  if (pw?.ok && data?.step === "mfa" && data.target) {
    return (
      <div>
        <CodeStep action={mfaAction} state={mfa} target={data.target} as="staff" next={next} label="Two-step verification code" />
        <Sandbox code={(pw.data as { sandboxCode?: string }).sandboxCode} />
      </div>
    );
  }
  return (
    <form action={pwAction} noValidate>
      <Msg s={pw} />
      <input type="hidden" name="next" value={next} />
      <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">Work email</label>
      <input id="email" name="email" type="email" autoComplete="username" className={input} />
      <label htmlFor="password" className="mb-1.5 mt-4 block text-sm font-semibold">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" className={input} />
      <button className="btn btn-ink mt-6 w-full justify-between" disabled={pending}>
        {pending ? "Checking…" : "Continue"} <ArrowRight width={18} height={18} />
      </button>
      <p className="mt-4 text-xs text-ink-soft">Staff accounts are created by a super admin. Every sign-in needs a second-step code.</p>
    </form>
  );
}
