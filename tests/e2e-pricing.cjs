/* eslint-disable @typescript-eslint/no-require-imports */
// End-to-end test of automatic pricing:
//   BASE_URL=http://localhost:3000 node tests/e2e-pricing.cjs
const { chromium } = require("playwright");
const B = process.env.BASE_URL ?? "http://localhost:3000", S = process.env.SHOTS_DIR ?? require("os").tmpdir();
const log = (...a) => console.log("•", ...a);

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const ctx = () => browser.newContext({ viewport: { width: 1360, height: 900 } });
  const watch = (p, tag) => { p.on("pageerror", (e) => errors.push(`${tag} pageerror: ${e.message}`)); p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(`${tag} console: ${m.text()}`)); };
  const otp = async (p) => (await p.locator("[role=note] code, p:has-text('Sandbox') code").last().textContent({ timeout: 15000 })).trim();
  const price = async (p) => (await p.locator("[aria-live=polite]:visible").first().innerText()).replace(/\s+/g, " ");
  const weekday = (() => { const d = new Date(Date.now() + 9 * 86400e3); while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); })();

  const book = async (p, { heavy = false, oven = false, phone }) => {
    await p.goto(B + "/book?service=regular-cleaning");
    await p.getByLabel("Property type").selectOption("Apartment");
    await p.getByLabel("Bedrooms").fill("2");
    await p.getByLabel("Bathrooms").fill("1");
    await p.getByLabel("Area or estate").fill("Kilimani");
    await p.getByLabel("Address").fill("Pricing Court, Flat 3");
    if (heavy) await p.locator("input[name=condition][value=heavy]").evaluate((e) => e.click());
    const first = await price(p);
    await p.getByRole("button", { name: /Continue/ }).click();
    await p.getByLabel("Preferred date").fill(weekday);
    await p.getByText("I confirm that I, or someone I trust").click();
    await p.getByRole("button", { name: /Continue/ }).click();
    if (oven) await p.locator("input[name=addons][value='Inside oven']").evaluate((e) => e.click());
    const withExtras = await price(p);
    await p.getByRole("button", { name: /Continue/ }).click();
    await p.getByLabel("Your name").fill("Price Tester");
    await p.locator("#contactPhone").fill(phone);
    await p.locator("button[type=submit]").last().click();
    await p.locator("input[name=code]").fill(await otp(p));
    await p.locator("button[type=submit]").last().click();
    await p.waitForURL(/\/account\/bookings\//, { timeout: 20000 });
    return { first, withExtras, id: new URL(p.url()).pathname.split("/").pop() };
  };

  // 1. Ordinary job: live price, instant confirmation
  const c = await (await ctx()).newPage(); watch(c, "customer");
  const a = await book(c, { oven: true, phone: "0711000881" });
  log("live price, step 1:", a.first.slice(0, 80));
  log("live price with oven:", a.withExtras.slice(0, 80));
  const main = await c.locator("main").innerText();
  log("instant price confirmed on booking page:", main.includes("Your price is confirmed"), "| accept button:", await c.getByRole("button", { name: "Accept and get invoice" }).count());
  await c.screenshot({ path: `${S}/pricing-instant-booking.png`, fullPage: true });

  // 2. Heavy condition: estimate, staff check
  const h = await (await ctx()).newPage(); watch(h, "heavy");
  const hv = await book(h, { heavy: true, phone: "0711000882" });
  log("heavy job live text:", hv.first.includes("Estimate"), "| booking page waits for staff:", (await h.locator("main").innerText()).includes("We will check your price"));

  // 3. Operations sees the breakdown and the reason
  const s = await (await ctx()).newPage(); watch(s, "admin");
  await s.goto(B + "/login?as=staff");
  await s.locator("#email").fill("admin@demo.auvira.test"); await s.locator("#password").fill("Demo-Auvira-2026!");
  await s.locator("form button.btn-ink").first().click();
  await s.locator("input[name=code]").fill(await otp(s)); await s.locator('button:has-text("Verify")').click();
  await s.waitForURL(/\/admin/, { timeout: 20000 });
  await s.goto(`${B}/admin/bookings/${hv.id}`);
  const at = await s.locator("main").innerText();
  log("admin sees breakdown + reason:", /price worked out at booking/i.test(at), at.includes("Needs a check: Heavy condition"), "| price prefilled:", await s.getByLabel("Price (KES)").inputValue());

  // 4. Admin changes labour cost; tester and new prices follow
  await s.goto(`${B}/admin/pricing`);
  await s.screenshot({ path: `${S}/admin-pricing.png`, fullPage: true });
  const before = (await s.locator("text=/KES [\\d,]+ \\(2 bed, 1 bath, Zone A\\)/").first().innerText());
  await s.locator("#labourKesPerHour").fill("400");
  await s.getByRole("button", { name: "Save pricing" }).click();
  await s.getByText("Pricing saved").first().waitFor({ timeout: 15000 });
  await s.reload();
  const after = (await s.locator("text=/KES [\\d,]+ \\(2 bed, 1 bath, Zone A\\)/").first().innerText());
  log("regular cleaning example before → after labour 350→400:", before, "→", after);
  await s.locator("#labourKesPerHour").fill("abc");
  await s.getByRole("button", { name: "Save pricing" }).click();
  log("bad number refused:", await s.getByText("Enter a number from").first().waitFor({ timeout: 8000 }).then(() => true, () => false));

  // 5. Public pricing page shows from-prices
  const pub = await (await ctx()).newPage(); watch(pub, "public");
  await pub.goto(B + "/pricing");
  log("public from-prices:", (await pub.locator("table:has-text(\"Typical job\") tbody tr").allInnerTexts()).slice(0, 3).map((t) => t.replace(/\s+/g, " ")).join(" | "));

  // reset for repeatable runs
  await s.goto(`${B}/admin/pricing`);
  await s.locator("input[name=confirm]").check();
  await s.getByRole("button", { name: "Reset to starter numbers" }).click();
  log("reset:", await s.getByText("Pricing reset").first().waitFor({ timeout: 10000 }).then(() => true, () => false));

  console.log("ERRORS:", errors.length ? errors : "none");
  await browser.close();
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
