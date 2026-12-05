/* eslint-disable @typescript-eslint/no-require-imports */
// End-to-end test of regular cleaning contracts:
//   BASE_URL=http://localhost:3000 node tests/e2e-contracts.cjs
const { chromium } = require("playwright");
const B = process.env.BASE_URL ?? "http://localhost:3000", S = process.env.SHOTS_DIR ?? require("os").tmpdir();
const log = (...a) => console.log("•", ...a);

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const ctx = () => browser.newContext({ viewport: { width: 1360, height: 900 } });
  const watch = (p, tag) => { p.on("pageerror", (e) => errors.push(`${tag} pageerror: ${e.message}`)); p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(`${tag} console: ${m.text()}`)); };
  const otp = async (p) => (await p.locator("[role=note] code, p:has-text('Sandbox') code").last().textContent({ timeout: 15000 })).trim();
  const staff = async (email) => {
    const p = await (await ctx()).newPage(); watch(p, email);
    await p.goto(B + "/login?as=staff");
    await p.locator("#email").fill(email); await p.locator("#password").fill("Demo-Auvira-2026!");
    await p.locator("form button.btn-ink").first().click();
    await p.locator("input[name=code]").fill(await otp(p)); await p.locator('button:has-text("Verify")').click();
    await p.waitForURL(/\/admin/, { timeout: 20000 });
    return p;
  };
  const start = new Date(Date.now() + 10 * 86400e3).toISOString().slice(0, 10);

  // 1. Customer requests a contract
  const c = await (await ctx()).newPage(); watch(c, "customer");
  await c.goto(B + "/regular-cleaning");
  await c.screenshot({ path: `${S}/contract-landing.png`, fullPage: true });
  await c.locator("select#serviceSlug").selectOption("regular-cleaning");
  await c.getByLabel("Property type").selectOption({ index: 1 });
  await c.getByLabel("Bedrooms or rooms").fill("3");
  await c.getByLabel("Area or estate").fill("Lavington");
  await c.getByLabel("Address").fill("Contract Court, House 7");
  await c.getByRole("button", { name: /Continue/ }).click();
  await c.locator("input[name=frequency][value=twice_weekly]").evaluate((e) => e.click());
  await c.locator("input[name=visitDays][value=Monday]").evaluate((e) => e.click());
  await c.locator("input[name=visitDays][value=Thursday]").evaluate((e) => e.click());
  await c.getByLabel("Start date").fill(start);
  await c.getByRole("button", { name: /Continue/ }).click();
  await c.locator("input[name=access][value=onsite_contact]").evaluate((e) => e.click());
  await c.getByRole("button", { name: /Continue/ }).click();
  log("named on-site person required:", await c.getByText("Enter the name of the person who will be there").first().isVisible().catch(() => false));
  await c.getByLabel("Name of the person on site").fill("Mary Wanjiku");
  await c.getByLabel("Their mobile number").fill("0722000444");
  await c.getByRole("button", { name: /Continue/ }).click();
  await c.getByLabel("Your name").fill("Peter Kamau");
  await c.locator("#contactPhone").fill("0711000555");
  await c.locator("button[type=submit]").last().click();
  await c.locator("input[name=code]").fill(await otp(c));
  await c.locator("button[type=submit]").last().click();
  await c.waitForURL(/\/account\/contracts\//, { timeout: 20000 });
  const cid = new URL(c.url()).pathname.split("/").pop();
  log("contract requested:", (await c.locator("[role=status]").innerText()).split("\n")[0]);

  // 2. Operations prices and sends it
  const ops = await staff("ops@demo.auvira.test");
  await ops.goto(B + "/admin");
  log("dashboard tile:", (await ops.locator('a[href="/admin/contracts?status=requested"]').innerText().catch(() => "missing")).replace(/\s+/g, " "));
  await ops.goto(`${B}/admin/contracts/${cid}`);
  await ops.getByLabel("Price per visit (KES)").fill("2500");
  await ops.getByLabel("Each visit includes").fill("All rooms dusted and vacuumed, floors mopped, kitchen and two bathrooms cleaned, bins emptied, beds made.");
  await ops.getByRole("button", { name: "Send contract to customer" }).click();
  await ops.getByText("Contract sent to the customer").first().waitFor({ timeout: 15000 });
  await ops.reload();
  log("offered status:", await ops.locator("main").getByText("Ready to review").first().isVisible());

  // 3. Customer reviews the PDF and accepts
  await c.goto(`${B}/account/contracts/${cid}`);
  const docHref = await c.getByRole("link", { name: /Read the full contract/ }).getAttribute("href");
  const d = await c.context().newPage();
  await d.goto(B + docHref);
  const docText = await d.locator(".doc-sheet").innerText();
  log("contract document:", docText.includes("KES 2,500"), docText.includes("Twice a week"), docText.includes("Mary Wanjiku"), (docText.match(/AUV-CON-\d{4}-\d{5}/) ?? ["no number"])[0]);
  await d.emulateMedia({ media: "print" });
  await d.pdf({ path: `${S}/doc-contract.pdf`, format: "A4", printBackground: true, preferCSSPageSize: true });
  await d.close();
  await c.getByRole("button", { name: "Accept contract" }).click();
  log("must tick terms:", await c.getByText("Tick the box").first().waitFor({ timeout: 8000 }).then(() => true, () => false));
  await c.locator("input[name=agree]").check();
  await c.getByLabel("Type your full name to sign").fill("Peter Kamau");
  await c.getByRole("button", { name: "Accept contract" }).click();
  await c.getByText("Contract accepted. Thank you.").first().waitFor({ timeout: 15000 }).catch(async () => { await c.screenshot({ path: `${S}/accept-fail.png`, fullPage: true }); console.log("PAGE:", (await c.locator("main").innerText()).slice(0, 900)); throw new Error("accept failed"); });
  await c.reload();
  log("customer sees active:", await c.locator("main").getByText("Active").first().isVisible());

  // 4. Operations schedules four weeks of visits
  await ops.goto(`${B}/admin/contracts/${cid}`);
  await ops.getByRole("button", { name: "Schedule visits" }).click();
  log("visits:", (await ops.getByText(/\d+ visits? scheduled/).first().innerText({ timeout: 15000 })));
  await ops.reload();
  log("visit rows:", await ops.locator("section:has(h2:has-text('Visits')) tbody tr").count(), "| billing card for ops (no invoice rights):", await ops.getByText("Invoice a month").count());
  await ops.screenshot({ path: `${S}/admin-contract.png`, fullPage: true });

  // 5. Super admin invoices the first month (finance permission)
  const adm = await staff("admin@demo.auvira.test");
  await adm.goto(`${B}/admin/contracts/${cid}`);
  await adm.getByLabel("Month").fill(start.slice(0, 7));
  await adm.getByRole("button", { name: "Issue invoice" }).click();
  log("invoice:", (await adm.getByText(/Invoice AUV-INV-.* issued|already invoiced|No visits/).first().innerText({ timeout: 15000 })));
  await adm.getByRole("button", { name: "Issue invoice" }).click();
  log("second invoice for same month refused:", await adm.getByText("already invoiced").first().waitFor({ timeout: 10000 }).then(() => true, () => false));

  // 6. Customer sees visits and the invoice; a visit links back to the contract
  await c.goto(`${B}/account/contracts/${cid}`);
  log("customer visits:", await c.locator("section:has(h2:has-text('Visits')) tbody tr").count(), "invoices:", await c.locator("section:has(h2:has-text('Monthly invoices')) tbody tr").count());
  await c.screenshot({ path: `${S}/account-contract.png`, fullPage: true });
  await c.locator("section:has(h2:has-text('Visits')) tbody a").first().click();
  await c.waitForURL(/\/account\/bookings\//);
  const vt = await c.locator("main").innerText();
  log("visit shows contract and on-site person:", vt.includes("Regular cleaning visit"), vt.includes("Mary Wanjiku"));

  // 7. Support can read but not change; phone masked
  const sup = await staff("support@demo.auvira.test");
  await sup.goto(`${B}/admin/contracts/${cid}`);
  const st = await sup.locator("main").innerText();
  log("support read-only:", (await sup.getByRole("button", { name: /Schedule visits|Update contract|Send contract/ }).count()) === 0, "phone masked:", !st.includes("+254711000555"));

  // 8. Pausing cancels the scheduled visits
  await ops.goto(`${B}/admin/contracts/${cid}`);
  await ops.getByLabel("Move to").selectOption("paused");
  await ops.getByLabel("Reason or note").fill("Family travelling for two weeks.");
  await ops.getByRole("button", { name: "Update contract" }).click();
  await ops.getByText("Contract updated").first().waitFor({ timeout: 15000 });
  await ops.reload();
  log("after pause, visit statuses:", [...new Set(await ops.locator("section:has(h2:has-text('Visits')) tbody tr td:nth-child(4)").allInnerTexts())].join(", "));

  console.log("ERRORS:", errors.length ? errors : "none");
  await browser.close();
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
