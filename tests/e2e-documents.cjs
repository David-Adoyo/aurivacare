/* eslint-disable @typescript-eslint/no-require-imports */
// End-to-end test of quotations, letters and invoice documents against a running server:
//   BASE_URL=http://localhost:3000 node tests/e2e-documents.cjs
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

  // 1. Customer requests a project quote
  const c = await (await ctx()).newPage(); watch(c, "customer");
  await c.goto(B + "/quote");
  await c.getByLabel("Project type").selectOption({ index: 1 });
  await c.getByLabel("Scope of work").fill("Post-construction clean of a two-storey office: floors, glass, washrooms.");
  await c.getByRole("button", { name: /Continue/ }).click();
  await c.getByLabel(/^Area/).fill("Westlands");
  await c.getByLabel("Site address").fill("Doc Test Plaza, Ring Road");
  await c.getByRole("button", { name: /Continue/ }).click();
  await c.getByLabel("Organisation").fill("Acacia Test Properties Ltd");
  await c.getByRole("button", { name: /Continue/ }).click();
  await c.getByLabel("Your name").fill("James Otieno");
  await c.getByLabel("Mobile number").fill("0711000333");
  await c.locator("button[type=submit]").last().click();
  await c.locator("input[name=code]").fill(await otp(c));
  await c.locator("button[type=submit]").last().click();
  await c.waitForURL(/\/account\/quotes\//, { timeout: 20000 });
  const qrId = new URL(c.url()).pathname.split("/").pop();
  log("quote request", qrId);

  // 2. Ops builds an itemised quotation
  const s = await staff("ops@demo.auvira.test");
  await s.goto(`${B}/admin/quotes/${qrId}`);
  await s.locator('input[name=line_desc]').first().fill("Post-construction deep clean, ground and first floor");
  await s.locator('input[name=line_qty]').first().fill("2");
  await s.locator('input[name=line_unit]').first().fill("floor");
  await s.locator('input[name=line_price]').first().fill("45000");
  await s.getByRole("button", { name: "+ Add line" }).click();
  await s.locator('input[name=line_desc]').nth(1).fill("Window and glass cleaning");
  await s.locator('input[name=line_qty]').nth(1).fill("120.5");
  await s.locator('input[name=line_unit]').nth(1).fill("m²");
  await s.locator('input[name=line_price]').nth(1).fill("150");
  log("live total shown:", (await s.locator("dd.text-lime").textContent()).trim());
  await s.getByLabel("Deposit (KES)").fill("30000");
  await s.getByLabel("Scope of work").fill("Full post-construction clean of two floors, including glass, floors and washrooms.");
  await s.getByLabel("Not included").fill("Waste removal from site.");
  await s.getByRole("button", { name: "Send quotation" }).click();
  await s.getByText("Quotation sent").first().waitFor({ timeout: 15000 });
  await s.reload();
  const qLink = s.locator('a[href^="/documents/quotation/"]').first();
  const qNumber = (await s.locator("li:has(a[href^='/documents/quotation/']) .font-semibold").first().textContent()).trim();
  const qHref = await qLink.getAttribute("href");
  log("quotation", qNumber, qHref);

  // 3. Quotation document (staff), on screen and as a PDF
  await s.goto(B + qHref);
  const qText = await s.locator(".doc-sheet").innerText();
  log("quotation shows number/lines/total:", qText.includes(qNumber), qText.includes("Window and glass cleaning"), qText.includes("KES 108,075"));
  await s.screenshot({ path: `${S}/doc-quotation.png`, fullPage: true });
  await s.emulateMedia({ media: "print" });
  await s.pdf({ path: `${S}/doc-quotation.pdf`, format: "A4", printBackground: true, preferCSSPageSize: true });
  await s.emulateMedia({ media: "screen" });

  // 4. Customer sees and opens their quotation; strangers cannot
  await c.reload();
  log("customer has PDF link:", await c.getByRole("link", { name: "View and download PDF" }).count());
  await c.goto(B + qHref);
  log("customer opens quotation:", (await c.locator(".doc-sheet").innerText()).includes(qNumber));
  const anon = await (await ctx()).newPage();
  const ar = await anon.goto(B + qHref); log("anonymous redirected to login:", anon.url().includes("/login"), "no document:", (await anon.locator(".doc-sheet").count()) === 0, ar.request().redirectedFrom() ? "server redirect" : "");
  const rec = await staff("recruit@demo.auvira.test");
  await rec.goto(B + qHref); log("recruitment staff blocked from quotation:", (await rec.locator(".doc-sheet").count()) === 0);

  // 5. Letters from the quote request
  await s.goto(`${B}/admin/quotes/${qrId}`);
  const cover = await s.locator('a[href^="/documents/letter/quotation-cover"]').getAttribute("href");
  await s.goto(B + cover);
  const coverText = await s.locator(".doc-sheet").innerText();
  log("cover letter filled:", coverText.includes("Dear James"), coverText.includes(qNumber), coverText.includes("KES 108,075"), "gaps:", (coverText.match(/\[[^\]]+\]/g) ?? []).join(" "));
  await s.screenshot({ path: `${S}/doc-letter.png`, fullPage: true });
  await s.emulateMedia({ media: "print" });
  await s.pdf({ path: `${S}/doc-letter.pdf`, format: "A4", printBackground: true, preferCSSPageSize: true });
  await s.emulateMedia({ media: "screen" });

  // 6. Template editing: change wording, see it on the next letter, reset
  const adm = await staff("admin@demo.auvira.test");
  await adm.goto(B + "/admin/letters");
  log("letter templates listed:", await adm.locator('a:has-text("Edit wording")').count());
  await adm.screenshot({ path: `${S}/admin-letters.png`, fullPage: true });
  await adm.goto(B + "/admin/letters/quotation-cover");
  const body = adm.locator("textarea[name=body]");
  await body.fill((await body.inputValue()).replace("Thank you for inviting AUVIRA CARE", "Many thanks for inviting AUVIRA CARE"));
  await adm.getByRole("button", { name: "Save wording" }).click();
  await adm.getByText("Template saved").first().waitFor();
  await adm.goto(B + cover);
  log("edited wording used:", (await adm.locator(".doc-sheet").innerText()).includes("Many thanks for inviting"));
  await adm.goto(B + "/admin/letters/quotation-cover");
  await adm.getByRole("button", { name: "Reset to the original wording" }).click();
  await adm.getByText("Template reset").first().waitFor();
  await adm.goto(B + cover);
  log("reset restores original:", (await adm.locator(".doc-sheet").innerText()).includes("Thank you for inviting"));
  await adm.goto(B + "/documents/letter/offer-of-employment?sample=1");
  log("offer letter sample has acceptance block:", (await adm.locator(".doc-sheet").innerText()).includes("Accepted by Grace Achieng"));
  await adm.goto(B + "/documents/letter/blank-letter");
  log("blank letterhead opens:", await adm.locator(".doc-sheet").count());
  await rec.goto(B + cover); log("recruitment blocked from quote letters:", (await rec.locator(".doc-sheet").count()) === 0);

  // 7. Customer accepts → invoice uses the quotation's lines
  await c.goto(`${B}/account/quotes/${qrId}`);
  await c.getByRole("button", { name: "Accept quote" }).click();
  await c.waitForURL(/\/account\/invoices\//, { timeout: 20000 }).catch(() => {});
  if (!/invoices/.test(c.url())) { await c.goto(`${B}/account`); await c.locator('a[href*="/account/invoices/"]').first().click(); await c.waitForURL(/invoices/); }
  const invId = new URL(c.url()).pathname.split("/").pop();
  await c.goto(`${B}/documents/invoice/${invId}`);
  const invText = await c.locator(".doc-sheet").innerText();
  log("invoice mirrors quotation lines:", invText.includes("Post-construction deep clean"), invText.includes("Window and glass cleaning"), invText.includes("KES 108,075"));
  await c.screenshot({ path: `${S}/doc-invoice.png`, fullPage: true });
  await s.goto(`${B}/documents/quotation/${qHref.split("/").pop()}`);
  log("accepted stamp:", (await s.locator(".doc-sheet").innerText()).includes("Accepted"));

  console.log("ERRORS:", errors.length ? errors : "none");
  await browser.close();
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
