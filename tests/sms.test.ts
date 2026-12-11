import { describe, expect, it } from "vitest";
import { atResult } from "@/server/notify";

const res = (statusCode: number, status: string) => ({ SMSMessageData: { Message: "Sent to 1/1", Recipients: [{ statusCode, status, number: "+254700000000", messageId: "ATXid_1", cost: "KES 0.8000" }] } });

describe("Africa's Talking responses", () => {
  it("counts sent, processed and queued messages as delivered to the network", () => {
    expect(atResult(201, res(101, "Success"))).toEqual({ ok: true, ref: "ATXid_1" });
    expect(atResult(201, res(102, "Queued")).ok).toBe(true);
  });
  it("treats a refused recipient as failed even when the request returns 201", () => {
    expect(atResult(201, res(405, "InsufficientBalance"))).toEqual({ ok: false, error: "InsufficientBalance (405)" });
    expect(atResult(201, res(406, "UserInBlacklist")).ok).toBe(false);
  });
  it("reports HTTP errors and empty answers", () => {
    expect(atResult(401, { SMSMessageData: { Message: "The supplied authentication is invalid" } })).toEqual({ ok: false, error: "The supplied authentication is invalid" });
    expect(atResult(201, null).ok).toBe(false);
  });
});
