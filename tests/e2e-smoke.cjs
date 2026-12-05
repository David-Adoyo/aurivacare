/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require("playwright");
// End-to-end smoke test against a running server: BASE_URL=http://localhost:3000 node tests/e2e-smoke.cjs
const B = process.env.BASE_URL ?? "http://localhost:3000", S = process.env.SHOTS_DIR ?? require("os").tmpdir();
const log = (...a) => console.log("•", ...a);
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const ctx = async () => { const c = await browser.newContext({ viewport: { width: 1360, height: 900 } }); return c; };
  const watch = (p, tag) => { p.on("pageerror", (e) => errors.push(`${tag} pageerror: ${e.message}`)); p.on("console", (m) => m.type() === "error" && errors.push(`${tag} console: ${m.text()}`)); };

  // 1. Guest booking with inline OTP
  const cc = await ctx(); const c = await cc.newPage(); watch(c, "customer");
  await c.goto(B + "/book?service=deep-cleaning");
  await c.getByLabel("Property type").selectOption({ index: 1 });
  await c.getByLabel("Bedrooms").fill("2");
  await c.getByLabel("Area or estate").fill("Kilimani");
  await c.getByLabel("Address").fill("Smoke Court, Flat 2");
  await c.getByRole("button", { name: /Continue/ }).click();
  await c.getByText("I'm flexible on the date").click();
  await c.getByRole("button", { name: /Continue/ }).click();
  // One-time cleans need someone on site: the step will not continue until confirmed.
  log("on-site rule blocks the step:", await c.getByText("will be there for the whole visit").first().isVisible());
  await c.getByText("I confirm that I, or someone I trust").click();
  await c.getByRole("button", { name: /Continue/ }).click();
  await c.getByRole("button", { name: /Continue/ }).click();
  await c.getByLabel("Your name").fill("Smoke Tester");
  await c.locator("#contactPhone").fill("0711000222");
  await c.screenshot({ path: `${S}/book-review.png`, fullPage: true });
  await c.locator('button[type=submit]').last().click();
  await c.waitForTimeout(4000); await c.screenshot({ path: `${S}/after-submit.png`, fullPage: true });
  console.log("alerts:", await c.locator('[role=alert],[role=status]').allTextContents());
  const code = (await c.locator("[role=note] code, p:has-text('Sandbox') code").last().textContent({ timeout: 15000 })).trim();
  log("OTP issued", code);
  await c.locator('input[name=code]').fill(code);
  await c.locator('button[type=submit]').last().click();
  await c.waitForURL(/\/account\/bookings\//, { timeout: 20000 });
  const bookingUrl = c.url(); log("booking created", bookingUrl);
  const bookingId = new URL(bookingUrl).pathname.split("/").pop();

  // 2. Staff: password + MFA, price the booking
  const sc = await ctx(); const s = await sc.newPage(); watch(s, "admin");
  await s.goto(B + "/login?as=staff");
  await s.locator("#email").fill("ops@demo.auvira.test");
  await s.locator("#password").fill("Demo-Auvira-2026!");
  await s.locator('button:has-text("Continue"), form button.btn-ink').first().click();
  const mfa = (await s.locator("[role=note] code, p:has-text('Sandbox') code").last().textContent({ timeout: 15000 })).trim();
  await s.locator('input[name=code]').fill(mfa);
  await s.locator('button:has-text("Verify")').click();
  await s.waitForURL(/\/admin/, { timeout: 20000 }).catch(async (e) => { await s.screenshot({ path: `${S}/staff-fail.png`, fullPage: true }); console.log("staff alerts", await s.locator("[role=alert],[role=status]").allTextContents(), s.url()); throw e; }); log("staff signed in", s.url());
  await s.screenshot({ path: `${S}/admin-dashboard.png` });
  await s.goto(`${B}/admin/bookings/${bookingId}`);
  await s.getByLabel("Price (KES)").fill("6500");
  await s.getByRole("button", { name: "Send price to customer" }).click();
  await s.getByText(/sent|Price/i).first().waitFor();
  await s.waitForTimeout(1500);
  log("priced");

  // 3. Customer accepts, gets invoice, pays via simulator
  await c.goto(bookingUrl);
  await c.getByRole("button", { name: "Accept and get invoice" }).click();
  await c.waitForURL(/\/account\/invoices\//, { timeout: 20000 }).catch(async () => { await c.waitForTimeout(2000); });
  if (!/invoices/.test(c.url())) { await c.goto(bookingUrl); await c.locator('a[href*="/account/invoices/"]').first().click(); await c.waitForURL(/invoices/); }
  log("invoice", c.url());
  await c.locator('form button[type=submit]').filter({ hasText: /Pay|Send/ }).first().click();
  await c.getByRole("button", { name: "Approve with PIN" }).click({ timeout: 15000 });
  await c.getByText(/Paid/).first().waitFor({ timeout: 20000 });
  await c.screenshot({ path: `${S}/invoice-paid.png`, fullPage: true });
  log("PAID ✓");

  // 4. Role isolation: support cannot see finance payouts
  const rc = await ctx(); const r = await rc.newPage();
  await r.goto(B + "/login?as=staff");
  await r.locator("#email").fill("support@demo.auvira.test"); await r.locator("#password").fill("Demo-Auvira-2026!");
  await r.locator('form button.btn-ink').first().click();
  const m2 = (await r.locator("[role=note] code, p:has-text('Sandbox') code").last().textContent({ timeout: 15000 })).trim();
  await r.locator('input[name=code]').fill(m2); await r.locator('button:has-text("Verify")').click();
  await r.waitForURL(/\/admin/);
  await r.goto(B + "/admin/payouts");
  log("support → payouts forbidden:", await r.getByText(/does not include this area/).first().isVisible().catch(() => false));

  // 5. Partner sees masked opportunity
  const pc = await ctx(); const p = await pc.newPage(); watch(p, "partner");
  await p.goto(B + "/login?as=partner&next=/partners/app");
  await p.locator("#target").fill("0700000202"); await p.locator("form button").first().click();
  const pcode = (await p.locator("[role=note] code, p:has-text('Sandbox') code").last().textContent({ timeout: 15000 })).trim();
  await p.locator('input[name=code]').fill(pcode); await p.locator('button:has-text("Verify")').click();
  await p.waitForURL(/partners\/app/); await p.screenshot({ path: `${S}/partner.png`, fullPage: true });
  log("partner portal ok; opportunity listed:", await p.getByText("OPP-DEMO-0001").first().isVisible().catch(() => false));

  // 6. Homepage + mobile
  const hc = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }); const h = await hc.newPage(); watch(h, "home");
  await h.goto(B + "/"); await h.screenshot({ path: `${S}/home.png` });
  await h.goto(B + "/guides/post-construction-cleaning-stages"); await h.screenshot({ path: `${S}/guide.png` });
  await h.goto(B + "/legal/terms"); await h.screenshot({ path: `${S}/legal.png` });

  console.log("ERRORS:", errors.length ? errors.join("\n") : "none");
  await browser.close();
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
