import { writeFileSync, mkdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { emailFor, welcomeEmail } from "@/server/notify/email";

describe("AUVIRA email design", () => {
  it("shows the staff code large, in the subject and the text version", () => {
    const e = emailFor("otp_staff_mfa", "Your AUVIRA verification code", "Your AUVIRA code is 482913.", { code: "482913", minutes: 10 });
    expect(e.subject).toBe("482913 is your AUVIRA admin code");
    expect(e.html).toContain("482913");
    expect(e.html).toContain("Finish signing in to AUVIRA admin");
    expect(e.text).toContain("482913");
    expect(e.html).toContain("#101C2C");
  });
  it("confirms email on customer sign-in codes", () => {
    const e = emailFor("otp_login", "x", "y", { code: "100200", minutes: 10 });
    expect(e.html).toContain("Confirm your email");
    expect(e.html).toContain("100200");
  });
  it("designs every other notification with the right button and escapes content", () => {
    const e = emailFor("booking_received", "Booking AUV-1 received", "Thanks <b>Ann</b>.\n\nWe will confirm soon.");
    expect(e.html).toContain("Open your account");
    expect(e.html).toContain("&lt;b&gt;Ann&lt;/b&gt;");
    expect(e.html).not.toContain("<b>Ann</b>");
    expect(e.text).toContain("/account");
    expect(emailFor("shift_new", "New shift", "x").html).toContain("/careers/app/shifts");
  });
  it("welcomes new accounts", () => {
    const w = welcomeEmail("customer", "Ann Wanjiru");
    expect(w.subject).toContain("email is confirmed");
    expect(w.html).toContain("Welcome to AUVIRA, Ann");
    expect(w.html).toContain("/book");
  });
  it("writes previews", () => {
    const dir = process.env.EMAIL_PREVIEW_DIR;
    if (!dir) return;
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/staff-code.html`, emailFor("otp_staff_mfa", "", "", { code: "482913", minutes: 10 }).html);
    writeFileSync(`${dir}/login-code.html`, emailFor("otp_login", "", "", { code: "100200", minutes: 10 }).html);
    writeFileSync(`${dir}/welcome.html`, welcomeEmail("customer", "Ann Wanjiru").html);
    writeFileSync(`${dir}/booking.html`, emailFor("booking_received", "Booking AUV-261205-SRWK received", "Thank you. We have your booking for deep cleaning in Kilimani on 8 Dec 2026, morning. We will confirm your price shortly.").html);
  });
});
