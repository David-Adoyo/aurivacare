/* eslint-disable @typescript-eslint/no-require-imports */
// End-to-end test of the admin menu, accounts view and the two-super-admin limit:
//   BASE_URL=http://localhost:3000 node tests/e2e-accounts.cjs
const { chromium } = require("playwright");
const B = process.env.BASE_URL ?? "http://localhost:3000", S = process.env.SHOTS_DIR ?? require("os").tmpdir();
const log = (...a) => console.log("•", ...a);

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const watch = (p, tag) => { p.on("pageerror", (e) => errors.push(`${tag} pageerror: ${e.message}`)); p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(`${tag} console: ${m.text()}`)); };
  const otp = async (p) => (await p.locator("[role=note] code, p:has-text('Sandbox') code").last().textContent({ timeout: 15000 })).trim();
  const staff = async (email, password = "Demo-Auvira-2026!", viewport = { width: 1360, height: 900 }) => {
    const p = await (await browser.newContext({ viewport })).newPage(); watch(p, email);
    await p.goto(B + "/login?as=staff");
    await p.locator("#email").fill(email); await p.locator("#password").fill(password);
    await p.locator("form button.btn-ink").first().click();
    await p.locator("input[name=code]").fill(await otp(p)); await p.locator('button:has-text("Verify")').click();
    await p.waitForURL(/\/admin/, { timeout: 20000 });
    return p;
  };
  const stamp = Date.now();

  // 1. Menu folds; hovering a section opens it
  const a = await staff("admin@demo.auvira.test");
  const finance = a.locator('nav[aria-label=Admin] button:has-text("Finance")');
  log("finance folded at start:", await finance.getAttribute("aria-expanded"), "finance list height:", await a.locator("#admin-group-finance").evaluate((e) => e.getBoundingClientRect().height));
  await a.screenshot({ path: `${S}/nav-folded.png` });
  await finance.hover(); await a.waitForTimeout(300);
  log("finance open on hover:", await finance.getAttribute("aria-expanded"), "finance list height:", await a.locator("#admin-group-finance").evaluate((e) => e.getBoundingClientRect().height));
  await a.screenshot({ path: `${S}/nav-hover.png` });
  await a.mouse.move(900, 500); await a.waitForTimeout(300);
  log("finance folds when pointer leaves:", await finance.getAttribute("aria-expanded"));

  // 2. Accounts: every type is listed
  await a.goto(B + "/admin/users");
  const tabs = (await a.locator('nav[aria-label="Account types"] a').allInnerTexts()).map((t) => t.replace(/\s+/g, " "));
  log("account tabs:", tabs.join(" | "));
  log("System section open on its own page:", await a.locator('nav[aria-label=Admin] button:has-text("System")').getAttribute("aria-expanded"));
  await a.screenshot({ path: `${S}/accounts-all.png`, fullPage: true });
  for (const t of ["customer", "partner", "applicant"]) {
    await a.goto(`${B}/admin/users?type=${t}`);
    log(`${t} rows:`, await a.locator("tbody tr").count());
  }
  await a.goto(`${B}/admin/users?type=partner`);
  await a.locator('tbody a:has-text("Open")').first().click();
  await a.waitForURL(/\/admin\/users\/[^/?]+$/);
  log("partner account shows company:", await a.getByText("Partner company").count() > 0);
  await a.screenshot({ path: `${S}/account-partner.png`, fullPage: true });

  // 3. Create a Finance staff account, then a second super admin, then a third is refused
  await a.goto(B + "/admin/users?type=staff");
  const create = async (email, role) => {
    await a.getByLabel("Full name").fill("Test " + role);
    await a.getByLabel("Work email").fill(email);
    const opts = await a.locator("select#role option").allInnerTexts();
    const opt = opts.find((o) => o.startsWith(role));
    if (!opt) return `role not offered (${role})`;
    await a.locator("select#role").selectOption({ label: opt });
    await a.getByLabel("Temporary password").fill("Temp-Password-2026!");
    await a.getByRole("button", { name: "Create staff account" }).click();
    await a.waitForTimeout(1500);
    return (await a.locator("[role=status], [role=alert], .text-danger").allInnerTexts()).join(" / ").replace(/\s+/g, " ").slice(0, 200);
  };
  log("finance:", await create(`fin.${stamp}@demo.auvira.test`, "Finance"));
  log("super admin #2:", await create(`sa2.${stamp}@demo.auvira.test`, "Super Administrator"));
  await a.reload();
  log("super admin offered after 2 exist:", (await a.locator("select#role option").allInnerTexts()).some((o) => o.startsWith("Super")), "|", (await a.getByText(/Super administrators: \d of 2/).innerText()));

  // 4. Server refuses a forged third super admin, even when the option is hidden
  await a.getByLabel("Work email").fill(`sa3.${stamp}@demo.auvira.test`);
  await a.getByLabel("Temporary password").fill("Temp-Password-2026!");
  await a.locator("select#role").evaluate((s) => { const o = document.createElement("option"); o.value = "super_admin"; o.text = "forged"; s.add(o); s.value = "super_admin"; });
  await a.getByRole("button", { name: "Create staff account" }).click();
  await a.waitForTimeout(1500);
  log("forged third super admin refused:", (await a.getByText(/already 2 super administrators/).count()) > 0);

  // 5. The new Finance user signs in and sees only finance areas
  const f = await staff(`fin.${stamp}@demo.auvira.test`, "Temp-Password-2026!");
  const sections = await f.locator('nav[aria-label=Admin] button[aria-expanded]').allInnerTexts();
  log("finance user sections:", sections.map((s) => s.split("\n")[0]).join(", "));
  await f.goto(B + "/admin/users"); log("finance user blocked from accounts:", (await f.locator("h1").innerText()).slice(0, 60));

  // 6. Account page: add a role, sign out everywhere
  await a.goto(B + `/admin/users?type=staff&q=fin.${stamp}`);
  await a.locator('tbody a:has-text("Open")').first().click();
  await a.waitForURL(/\/admin\/users\/[^/?]+$/);
  await a.getByRole("button", { name: "Add role" }).waitFor();
  await a.locator('form:has(button:has-text("Add role")) select').selectOption("support");
  await a.getByRole("button", { name: "Add role" }).click();
  await a.getByText("Customer Support role added").waitFor({ timeout: 10000 });
  log("role added on account page: true");
  await a.getByRole("button", { name: "Sign out everywhere" }).click();
  await a.getByText("Signed out on every device").waitFor({ timeout: 10000 });
  await f.goto(B + "/admin"); await f.waitForURL(/\/login/, { timeout: 10000 }).catch(() => {}); log("finance user signed out:", f.url().includes("/login"), f.url().slice(0, 60));
  await a.screenshot({ path: `${S}/account-staff.png`, fullPage: true });

  // 7. Mobile: menu folded behind a button
  const m = await staff("admin@demo.auvira.test", undefined, { width: 390, height: 844 });
  log("mobile menu hidden until tapped:", !(await m.locator("#admin-menu").isVisible()));
  await m.getByRole("button", { name: "Menu", exact: true }).click();
  await m.locator('nav[aria-label=Admin] button:has-text("Operations")').click();
  log("mobile tap opens section:", await m.locator('nav[aria-label=Admin] a[href="/admin/bookings"]').isVisible());
  await m.screenshot({ path: `${S}/nav-mobile.png` });

  console.log("ERRORS:", errors.length ? errors : "none");
  await browser.close();
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
