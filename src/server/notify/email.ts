import "server-only";

/**
 * AUVIRA email design. Every email the platform sends goes through here
 * (invoices and receipts have their own richer layout in billing-mail.ts).
 * Table layout + inline styles so it renders in Gmail, Outlook and phones.
 */

const NAVY = "#101C2C", LIME = "#C3D12E", SOFT = "#667080", MIST = "#f3f5f7";

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

export const emailBase = () => (process.env.APP_URL ?? process.env.PUBLIC_BASE_URL ?? "https://auvira.co.ke").replace(/\/$/, "");

export type EmailParts = {
  /** Short line shown in the inbox list after the subject. */
  preheader: string;
  eyebrow?: string;
  heading: string;
  paragraphs: string[];
  /** A one-time code, shown large. */
  code?: string;
  button?: { label: string; href: string };
  /** Small print under the button. */
  note?: string;
};

export function brandedEmail(p: EmailParts): string {
  const base = emailBase();
  const paras = p.paragraphs.map((t) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#3a404a">${esc(t).replace(/\n/g, "<br>")}</p>`).join("");
  const code = p.code
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px;background:${NAVY};border-radius:14px"><tr><td align="center" style="padding:22px 16px">
<div style="font-size:11px;letter-spacing:3px;font-weight:700;color:${LIME};text-transform:uppercase">Your code</div>
<div style="font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:38px;line-height:1.2;font-weight:800;letter-spacing:10px;color:#ffffff;margin-top:6px">${esc(p.code)}</div>
</td></tr></table>`
    : "";
  const button = p.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 6px"><tr><td style="background:${LIME};border-radius:999px"><a href="${esc(p.button.href)}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:800;color:${NAVY};text-decoration:none">${esc(p.button.label)} &rarr;</a></td></tr></table>`
    : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(p.heading)}</title></head>
<body style="margin:0;padding:0;background:${MIST};font-family:Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${MIST}">${esc(p.preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${MIST};padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="background:${NAVY};padding:22px 28px"><a href="${base}" style="text-decoration:none"><img src="${base}/icon-512.png" width="34" height="34" alt="" style="vertical-align:middle;border-radius:8px;border:0"> <span style="vertical-align:middle;color:#ffffff;font-size:20px;font-weight:800;letter-spacing:4px;margin-left:8px">AUVIRA</span></a></td></tr>
<tr><td style="height:5px;background:${LIME};font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:30px 28px 26px">
${p.eyebrow ? `<div style="font-size:11px;letter-spacing:2.5px;font-weight:700;color:${SOFT};text-transform:uppercase;margin:0 0 10px">${esc(p.eyebrow)}</div>` : ""}
<h1 style="margin:0 0 16px;font-size:25px;line-height:1.25;color:${NAVY}">${esc(p.heading)}</h1>
${code}${paras}${button}
${p.note ? `<p style="margin:16px 0 0;font-size:13px;line-height:1.55;color:${SOFT}">${esc(p.note)}</p>` : ""}
</td></tr>
<tr><td style="padding:20px 28px;background:${NAVY};color:#c9ced6;font-size:12px;line-height:1.7">
<span style="color:#ffffff;font-weight:700;letter-spacing:2px">AUVIRA</span> &middot; Nairobi, Kenya<br>
Professional cleaning. Trusted people. <span style="color:${LIME}">Better spaces.</span><br>
<a href="${base}" style="color:#c9ced6">auvira.co.ke</a> &middot; <a href="${base}/legal/privacy" style="color:#c9ced6">Privacy</a> &middot; <a href="${base}/contact" style="color:#c9ced6">Contact us</a>
</td></tr>
</table>
<p style="margin:14px 0 0;font-size:11px;line-height:1.5;color:#98a0ab">You are receiving this because of activity on your AUVIRA account. AUVIRA will never ask for your code or password.</p>
</td></tr></table></body></html>`;
}

/** Where each kind of message should take the reader. */
function buttonFor(template: string): { label: string; href: string } | undefined {
  const b = emailBase();
  if (/^(booking|quote|payment|contract|invoice|receipt)/.test(template)) return { label: "Open your account", href: `${b}/account` };
  if (/^(application|interview|training)/.test(template)) return { label: "Track your application", href: `${b}/careers/app` };
  if (/^shift/.test(template)) return { label: "See your shifts", href: `${b}/careers/app/shifts` };
  if (/^(partner|opportunity|work_order|payout)/.test(template)) return { label: "Open the partner portal", href: `${b}/partners/app` };
  if (/^dispatch/.test(template)) return { label: "Open bookings", href: `${b}/admin/bookings` };
  return undefined;
}

const EYEBROW: [RegExp, string][] = [
  [/^booking_review/, "Your feedback"],
  [/^booking/, "Booking"],
  [/^quote/, "Quotation"],
  [/^payment/, "Payment"],
  [/^contract/, "Cleaning contract"],
  [/^(application|interview)/, "Careers"],
  [/^shift/, "Your shifts"],
  [/^(partner|opportunity)/, "Partners"],
  [/^dispatch/, "Needs a cleaner"],
];

/** Builds the designed version of any email that does not bring its own HTML. */
export function emailFor(template: string, subject: string, body: string, extra: { code?: string; minutes?: number } = {}): { subject: string; html: string; text: string } {
  if (template === "otp_staff_mfa" && extra.code) {
    const parts: EmailParts = {
      preheader: `${extra.code} is your AUVIRA admin code. It expires in ${extra.minutes} minutes.`,
      eyebrow: "Staff sign-in",
      heading: "Finish signing in to AUVIRA admin",
      code: extra.code,
      paragraphs: [`Your password was just entered on the AUVIRA admin sign-in page. Enter this code to finish signing in. It expires in ${extra.minutes} minutes and works once.`],
      note: "If this was not you, someone knows your password: sign in and change it straight away, or tell the super administrator.",
    };
    return { subject: `${extra.code} is your AUVIRA admin code`, html: brandedEmail(parts), text: `${parts.paragraphs[0]}\n\nYour code: ${extra.code}\n\n${parts.note}` };
  }
  if (template === "otp_staff_reset" && extra.code) {
    const parts: EmailParts = {
      preheader: `${extra.code} is your AUVIRA password reset code. It expires in ${extra.minutes} minutes.`,
      eyebrow: "Password reset",
      heading: "Reset your AUVIRA admin password",
      code: extra.code,
      paragraphs: [`Someone asked to reset the password for this AUVIRA staff account. Enter this code on the staff sign-in page, under "Forgot password?", then choose a new password. It expires in ${extra.minutes} minutes and works once.`],
      note: "Did not ask for this? Ignore this email: your password stays the same. If it keeps happening, tell the super administrator.",
    };
    return { subject: `${extra.code} is your AUVIRA password reset code`, html: brandedEmail(parts), text: `${parts.paragraphs[0]}\n\nYour code: ${extra.code}\n\n${parts.note}` };
  }
  if (template === "otp_login" && extra.code) {
    const parts: EmailParts = {
      preheader: `${extra.code} is your AUVIRA code. It expires in ${extra.minutes} minutes.`,
      eyebrow: "Confirm your email",
      heading: "Your AUVIRA sign-in code",
      code: extra.code,
      paragraphs: [`Enter this code on AUVIRA to confirm this email address and sign in. It expires in ${extra.minutes} minutes and works once. No password needed.`],
      note: "Did not ask for this? You can ignore this email; nobody can sign in without the code. Never share it, not even with AUVIRA staff.",
    };
    return { subject: `${extra.code} is your AUVIRA code`, html: brandedEmail(parts), text: `${parts.paragraphs[0]}\n\nYour code: ${extra.code}\n\n${parts.note}` };
  }
  const eyebrow = EYEBROW.find(([re]) => re.test(template))?.[1];
  const button = buttonFor(template);
  const paragraphs = body.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
  const html = brandedEmail({ preheader: paragraphs[0]?.slice(0, 120) ?? subject, eyebrow, heading: subject, paragraphs, button });
  return { subject, html, text: `${body}${button ? `\n\n${button.label}: ${button.href}` : ""}\n\nAUVIRA · Professional cleaning. Trusted people. Better spaces.` };
}

export function welcomeEmail(role: string, name?: string | null) {
  const b = emailBase();
  const first = name?.trim().split(/\s+/)[0];
  const where: Record<string, { label: string; href: string; line: string }> = {
    customer: { label: "Book a clean", href: `${b}/book`, line: "Book a clean, see your price before you pay, pay by M-Pesa and track every visit from your account." },
    partner: { label: "Open the partner portal", href: `${b}/partners/app`, line: "Upload your company documents so we can verify you, then start quoting on cleaning jobs in your areas." },
    applicant: { label: "Track your application", href: `${b}/careers/app`, line: "Track your applications, answer interview invitations and work through the training modules in your portal." },
  };
  const w = where[role] ?? where.customer;
  const parts: EmailParts = {
    preheader: "Your email is confirmed and your AUVIRA account is ready.",
    eyebrow: "Email confirmed",
    heading: `Welcome to AUVIRA${first ? `, ${first}` : ""}`,
    paragraphs: ["Your email address is confirmed and your account is ready. You sign in with a one-time code each time: no password to remember.", w.line],
    button: { label: w.label, href: w.href },
    note: "Need a hand? Reply to this email and our team will help.",
  };
  return { subject: "Welcome to AUVIRA: your email is confirmed", html: brandedEmail(parts), text: `${parts.paragraphs.join("\n\n")}\n\n${w.label}: ${w.href}` };
}
