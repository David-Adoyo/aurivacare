"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/app/ActionForm";
import { Input, Checks } from "@/components/app/fields";
import { checkPayment, payInvoice, simulatePhone } from "@/server/actions/customer";

type Pending = { id: string; amount: string; phone: string; simulated: boolean } | null;

export function PaymentPanel({ invoiceId, phone, pending, deposit, outstanding, sandbox }: { invoiceId: string; phone: string; pending: Pending; deposit: string | null; outstanding: string; sandbox: boolean }) {
  const router = useRouter();
  // While a request is waiting on the phone, refresh every few seconds (max ~2 minutes).
  useEffect(() => {
    if (!pending) return;
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      if (n > 30) clearInterval(t);
      router.refresh();
    }, 4000);
    return () => clearInterval(t);
  }, [pending, router]);

  if (pending) {
    return (
      <div className="grid gap-4">
        <div role="status" className="flex items-start gap-3 rounded-[14px] bg-sky/30 p-4">
          <span aria-hidden className="mt-1 size-3 animate-pulse rounded-full bg-navy" />
          <div className="text-sm">
            <p className="font-semibold">Waiting for M-Pesa: {pending.amount}</p>
            <p className="mt-1 text-ink-soft">Check {pending.phone} for the M-Pesa prompt and enter your PIN. This page updates by itself.</p>
          </div>
        </div>
        <ActionForm action={checkPayment}>
          <input type="hidden" name="paymentId" value={pending.id} />
          <SubmitButton className="btn btn-ghost !min-h-11 text-sm" pendingLabel="Checking…">I have approved it: check now</SubmitButton>
        </ActionForm>
        {pending.simulated && sandbox && (
          <div className="rounded-[14px] border border-dashed border-navy/40 p-4">
            <p className="text-sm"><span className="font-semibold">Sandbox phone.</span> No Daraja credentials are set, so play the customer&apos;s phone. The result goes through the same verified callback handler as a real M-Pesa payment.</p>
            <ActionForm action={simulatePhone} className="mt-3 flex flex-wrap gap-2">
              <input type="hidden" name="paymentId" value={pending.id} />
              <SubmitButton className="btn btn-lime !min-h-11 text-sm" name="decision" value="approve">Approve with PIN</SubmitButton>
              <SubmitButton className="btn btn-ghost !min-h-11 text-sm" name="decision" value="cancel">Cancel on phone</SubmitButton>
            </ActionForm>
          </div>
        )}
      </div>
    );
  }
  return (
    <ActionForm action={payInvoice} className="grid gap-4">
      <input type="hidden" name="invoiceId" value={invoiceId} />
      {deposit ? (
        <Checks
          name="purpose"
          type="radio"
          label="Amount"
          required
          defaultValues={["deposit"]}
          options={[
            { value: "deposit", label: `Deposit ${deposit}` },
            { value: "full", label: `Full balance ${outstanding}` },
          ]}
        />
      ) : (
        <input type="hidden" name="purpose" value="full" />
      )}
      <Input name="phone" label="M-Pesa number" required defaultValue={phone} inputMode="tel" autoComplete="tel" />
      <SubmitButton className="btn btn-lime w-full justify-center" pendingLabel="Sending prompt…">
        Pay {deposit ? "" : outstanding} with M-Pesa
      </SubmitButton>
      <p className="text-xs text-ink-soft">You will get an M-Pesa prompt on your phone. We never see or store your PIN.</p>
    </ActionForm>
  );
}
