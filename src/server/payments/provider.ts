import "server-only";
import { hmac } from "../crypto";

/**
 * Provider-agnostic payment interface (Masterplan §11). M-Pesa Express (STK
 * Push) via Daraja when credentials exist; otherwise a sandbox SIMULATOR that
 * produces Daraja-shaped callbacks through the same verified callback path.
 * Cards plug in later via {{CARD_PROVIDER}} by implementing this interface.
 */
export type InitiateResult =
  | { ok: true; checkoutRequestId: string; merchantRequestId: string }
  | { ok: false; error: string };
export type StatusResult = {
  state: "paid" | "failed" | "pending";
  receipt?: string;
  reason?: string;
  raw: unknown;
};

export interface PaymentProvider {
  readonly name: "mpesa_daraja" | "mpesa_simulator";
  initiate(args: {
    amountKes: number;
    phone: string;
    accountRef: string;
    description: string;
  }): Promise<InitiateResult>;
  queryStatus(checkoutRequestId: string): Promise<StatusResult>;
}

const env = (k: string) => process.env[k];
const DARAJA_BASE = () =>
  env("MPESA_ENV") === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";

export function callbackUrl(): string {
  const base = env("PUBLIC_BASE_URL") ?? "http://localhost:3000";
  // Secret path segment: Daraja does not sign callbacks, so the URL itself is a capability.
  return `${base}/api/payments/mpesa/callback/${hmac("mpesa-callback").slice(0, 24)}`;
}
export const callbackSecret = () => hmac("mpesa-callback").slice(0, 24);

function timestamp() {
  const d = new Date(Date.now() + 3 * 3600e3); // EAT
  return d
    .toISOString()
    .replace(/[-:TZ.]/g, "")
    .slice(0, 14);
}

class Daraja implements PaymentProvider {
  readonly name = "mpesa_daraja" as const;
  private shortcode = env("MPESA_SHORTCODE") ?? "174379";
  private async tokenFor() {
    const basic = Buffer.from(
      `${env("MPESA_CONSUMER_KEY")}:${env("MPESA_CONSUMER_SECRET")}`,
    ).toString("base64");
    const r = await fetch(
      `${DARAJA_BASE()}/oauth/v1/generate?grant_type=client_credentials`,
      {
        signal: AbortSignal.timeout(15_000),
        headers: { Authorization: `Basic ${basic}` },
      },
    );
    if (!r.ok) throw new Error(`Daraja auth failed (${r.status})`);
    return ((await r.json()) as { access_token: string }).access_token;
  }
  private password(ts: string) {
    return Buffer.from(
      `${this.shortcode}${env("MPESA_PASSKEY")}${ts}`,
    ).toString("base64");
  }
  async initiate({
    amountKes,
    phone,
    accountRef,
    description,
  }: {
    amountKes: number;
    phone: string;
    accountRef: string;
    description: string;
  }): Promise<InitiateResult> {
    const ts = timestamp();
    const msisdn = phone.replace("+", "");
    const r = await fetch(`${DARAJA_BASE()}/mpesa/stkpush/v1/processrequest`, {
      signal: AbortSignal.timeout(15_000),
      method: "POST",
      headers: {
        Authorization: `Bearer ${await this.tokenFor()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: this.shortcode,
        Password: this.password(ts),
        Timestamp: ts,
        TransactionType: env("MPESA_TILL")
          ? "CustomerBuyGoodsOnline"
          : "CustomerPayBillOnline",
        Amount: Math.ceil(amountKes),
        PartyA: msisdn,
        PartyB: env("MPESA_TILL") ?? this.shortcode,
        PhoneNumber: msisdn,
        CallBackURL: callbackUrl(),
        AccountReference: accountRef.slice(0, 12),
        TransactionDesc: description.slice(0, 13),
      }),
    });
    const j = (await r.json()) as {
      ResponseCode?: string;
      CheckoutRequestID?: string;
      MerchantRequestID?: string;
      errorMessage?: string;
      ResponseDescription?: string;
    };
    if (j.ResponseCode === "0" && j.CheckoutRequestID)
      return {
        ok: true,
        checkoutRequestId: j.CheckoutRequestID,
        merchantRequestId: j.MerchantRequestID ?? "",
      };
    return {
      ok: false,
      error: j.errorMessage ?? j.ResponseDescription ?? "M-Pesa request failed",
    };
  }
  async queryStatus(checkoutRequestId: string): Promise<StatusResult> {
    const ts = timestamp();
    const r = await fetch(`${DARAJA_BASE()}/mpesa/stkpushquery/v1/query`, {
      signal: AbortSignal.timeout(15_000),
      method: "POST",
      headers: {
        Authorization: `Bearer ${await this.tokenFor()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: this.shortcode,
        Password: this.password(ts),
        Timestamp: ts,
        CheckoutRequestID: checkoutRequestId,
      }),
    });
    const j = (await r.json()) as {
      ResultCode?: string;
      ResultDesc?: string;
      errorCode?: string;
    };
    if (j.ResultCode === "0") return { state: "paid", raw: j }; // receipt arrives via callback; query confirms success
    if (j.ResultCode !== undefined)
      return { state: "failed", reason: j.ResultDesc, raw: j };
    return { state: "pending", raw: j };
  }
}

/** In-memory record of simulated customer decisions (sandbox only). */
const sim = new Map<
  string,
  { state: "pending" | "paid" | "failed"; receipt?: string }
>();
export function simulatorDecide(checkoutRequestId: string, approve: boolean) {
  const receipt = approve
    ? `SIM${Math.random().toString(36).slice(2, 10).toUpperCase()}`
    : undefined;
  sim.set(checkoutRequestId, { state: approve ? "paid" : "failed", receipt });
  return receipt;
}

class Simulator implements PaymentProvider {
  readonly name = "mpesa_simulator" as const;
  async initiate(): Promise<InitiateResult> {
    const id = `ws_CO_SIM_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    sim.set(id, { state: "pending" });
    return {
      ok: true,
      checkoutRequestId: id,
      merchantRequestId: `SIM-${Date.now()}`,
    };
  }
  async queryStatus(id: string): Promise<StatusResult> {
    const s = sim.get(id);
    if (!s || s.state === "pending")
      return { state: "pending", raw: { simulated: true } };
    return {
      state: s.state,
      receipt: s.receipt,
      raw: { simulated: true, ...s },
    };
  }
}

/** M-Pesa is not configured on the live site. */
export class PaymentsUnavailable extends Error {
  constructor() {
    super(
      "M-Pesa payments are temporarily unavailable. Please try again later or contact us.",
    );
  }
}

export function paymentProvider(): PaymentProvider {
  if (
    env("MPESA_CONSUMER_KEY") &&
    env("MPESA_CONSUMER_SECRET") &&
    env("MPESA_PASSKEY")
  )
    return new Daraja();
  // The live site never falls back to the simulator: a customer could "approve" a payment that never happened.
  if (env("APP_ENV") === "production" || env("VERCEL_ENV") === "production")
    throw new PaymentsUnavailable();
  return new Simulator();
}
