/* eslint-disable @typescript-eslint/no-require-imports */
// End-to-end test of automatic invoice and receipt emails.
// Needs a mock Resend that saves what it receives:
//   RESEND_API_KEY=re_test RESEND_API_BASE=http://localhost:4010 APP_URL=http://localhost:3000 (on the server)
//   MAIL_DIR=<dir the mock writes to> BASE_URL=http://localhost:3000 node tests/e2e-billing-mail.cjs
const { chromium } = require("playwright");
const fs = require("fs");
const B = process.env.BASE_URL ?? "http://localhost:3000", MAIL = process.env.MAIL_DIR, S = process.env.SHOTS_DIR ?? require("os").tmpdir();
const log = (...a) => console.log("•", ...a);
const mails = () => fs.readdirSync(MAIL).filter((f) => /^\d+\.json$/.test(f)).map((f) => ({ n: +f.split(".")[0], ...JSON.parse(fs.readFileSync(`${MAIL}/${f}`, "utf8")) })).sort((a, b) => a.n - b.n);
const waitFor = async (pred, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { const m = mails().find(pred); if (m) return m; await new Promise((r) => setTimeout(r, 300)); } return null; };

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const p = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  const otp = async () => (await p.locator("[role=note] code, p:has-text('Sandbox') code").last().textContent({ timeout: 15000 })).trim();
  const weekday = (() => { const d = new Date(Date.now() + 9 * 86400e3); while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); })();
  const email = `mail.test+${Date.now()}@example.com`;
  const before = mails().length;

  // 1. Book a regular clean with an email address
  await p.goto(B + "/book?service=regular-cleaning");
  await p.getByLabel("Property type").selectOption("Apartment");
  await p.getByLabel("Bedrooms").fill("2");
  await p.getByLabel("Bathrooms").fill("1");
  await p.getByLabel("Area or estate").fill("Kilimani");
  await p.getByLabel("Address").fill("Mail Court, Flat 7");
  await p.getByRole("button", { name: /Continue/ }).click();
  await p.getByLabel("Preferred date").fill(weekday);
  await p.getByText("I confirm that I, or someone I trust").click();
  await p.getByRole("button", { name: /Continue/ }).click();
  await p.getByRole("button", { name: /Continue/ }).click();
  await p.getByLabel("Your name").fill("Wanjiku Mail");
  await p.locator("#contactPhone").fill("0711000991");
  await p.locator("input[name=contactEmail]").fill(email);
  await p.locator("button[type=submit]").last().click();
  await p.locator("input[name=code]").fill(await otp());
  await p.locator("button[type=submit]").last().click();
  await p.waitForURL(/\/account\/bookings\//, { timeout: 20000 });
  log("booked; emails so far:", mails().length - before);

  // 2. Accept the price: invoice email should go out with no staff step
  await p.getByRole("button", { name: "Accept and get invoice" }).click();
  await p.waitForURL(/\/account\/invoices\//, { timeout: 20000 });
  const inv = await waitFor((m) => m.n > before && m.to === email && /^Invoice /.test(m.subject));
  log("invoice email:", !!inv, inv && `"${inv.subject}" → ${inv.to} | attachments ${inv.attachments.join(",")} | reply_to ${inv.reply_to} | from ${inv.from} | auth ${inv.auth}`);
  if (inv) {
    const pdf = fs.readFileSync(`${MAIL}/${inv.n}-${inv.attachments[0]}`);
    log("invoice PDF:", pdf.subarray(0, 5).toString(), `${pdf.length} bytes`, "| html has pay link:", fs.readFileSync(`${MAIL}/${inv.n}.html`, "utf8").includes("/account/invoices/"));
  }
  await p.reload();
  log("invoice page shows emailed:", (await p.locator("main").innerText()).includes(`We emailed this invoice to ${email}`));

  // 3. Pay by (sandbox) M-Pesa: receipt email should follow
  await p.getByRole("button", { name: /Pay|Send/ }).first().click();
  await p.getByRole("button", { name: "Approve with PIN" }).click({ timeout: 15000 });
  const rec = await waitFor((m) => m.to === email && /^Receipt /.test(m.subject), 20000);
  log("receipt email:", !!rec, rec && `"${rec.subject}" | attachments ${rec.attachments.join(",")}`);
  if (rec) log("receipt html mentions fully paid:", fs.readFileSync(`${MAIL}/${rec.n}.html`, "utf8").includes("fully paid"));
  await p.reload();
  await p.waitForTimeout(500);
  const receiptLink = p.locator("a", { hasText: /^Receipt AUV-RCT-/ }).first();
  log("receipt link on invoice page:", await receiptLink.innerText().catch(() => "missing"));
  const href = await receiptLink.getAttribute("href").catch(() => null);
  if (href) {
    await p.goto(B + href);
    log("receipt page:", (await p.locator("article").innerText()).replace(/\s+/g, " ").slice(0, 160));
    await p.screenshot({ path: `${S}/receipt-page.png`, fullPage: true });
  }

  // 4. Customer asks for another copy
  await p.goBack();
  const n0 = mails().length;
  await p.getByRole("button", { name: "Email me a copy" }).click();
  await p.getByText(/emailed to/).first().waitFor({ timeout: 15000 }).catch(() => {});
  log("copy sent:", mails().length > n0);

  // 5. PDF download route
  const id = new URL(p.url()).pathname.split("/").pop();
  const r = await p.request.get(`${B}/api/documents/invoice/${id}`);
  log("PDF route:", r.status(), r.headers()["content-type"]);
  const anon = await (await browser.newContext()).request.get(`${B}/api/documents/invoice/${id}`);
  log("PDF route without sign-in:", anon.status());

  console.log("ERRORS:", errors.length ? errors : "none");
  await browser.close();
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
