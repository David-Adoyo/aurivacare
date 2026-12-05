# Open questions

## Business details (Admin → Settings)
Staff fill these in at **Admin → Settings → Business details**; saving updates the site straight away. Until set they show as `{{TOKEN}}` pills in previews and are hidden in production. The Admin dashboard and Settings page list whatever is still needed for launch. Defaults live in `src/config/business.ts`.

- [ ] `LEGAL_ENTITY`, `KRA_PIN`: registered name and PIN (footer, invoices)
- [x] `DOMAIN`: `auvira.co.ke` (added to Vercel; DNS records still to be set at the registrar, see DEPLOYMENT.md)
- [x] `PHONE`, `WHATSAPP`: +254 786 111 185
- [x] `SUPPORT_HOURS`: Mon–Fri, 9am–5pm
- [x] `SUPPORT_EMAIL`: support@auvira.co.ke; `INFO_EMAIL`: info@auvira.co.ke (mailboxes not yet set up)
- [ ] `OFFICE_ADDRESS`: only if real and public
- [ ] Coverage areas (Admin → Settings): turn on the live out-of-area check in the booking panel
- [x] `LAUNCH_SERVICES`: regular, deep, move-out, sofa & carpet, Airbnb turnover. Only these book instantly; everything else goes to `/quote`.
- [ ] Pricing (Admin → Pricing): starter numbers in use (KES 350 per cleaner-hour, 60% margin, zone fees 300/500/800, 10% weekend). Replace with real costs, timings, add-on prices and zones.
- [x] `CANCELLATION_POLICY`, `DEPOSIT_POLICY`, `SUPPLIES_POLICY`: defaults written (24h free, 50% within 24h, full charge for no-access; full payment before visit, 50% project deposit; team brings supplies). Confirm or edit in Settings.
- [ ] `RECLEAN_PROMISE` (+ short form): the trust-strip item and `/our-promise` link stay hidden until set
- [ ] `SIGNATORY_NAME`, `SIGNATORY_TITLE`: who signs quotations and letters (blank shows "Authorised signatory")
- [ ] `QUOTE_TERMS`, `QUOTE_VALID_DAYS`: standard quotation terms (defaults provided) and validity (30 days)
- [ ] `CONTRACT_TERMS`, `CONTRACT_NOTICE_DAYS`: standard terms printed on regular cleaning contracts (defaults provided) and notice to end early (30 days). Have them reviewed with the legal drafts.
- [ ] Letter wording (Admin → Letter templates): review the 13 default templates, especially the offer of employment
- [ ] `INSURANCE_COVER`, `COMMISSION_MODEL`, `PAYBILL_OR_TILL`, `CARD_PROVIDER`, `LEAD_TIME_DAYS`, `CONFIRM_SLA`

## Design decisions to confirm
- [ ] **Four homepage sections** (masterplan says three). Chosen split: 1 Hero/booking/pathways · 2 Services · 3 Our standard (trust circles + project-quote CTA) · 4 Ecosystem (three audiences, FAQ, closing CTA). The masterplan's §1 and §20 acceptance tests need updating to "four".
- [ ] **Deep lime #C3D12E is the theme colour** (#AAB81C for the favicon swoosh), with midnight navy #101C2C as its complement. The footer is midnight navy with lime accents.
- [ ] Page background is white (reference) rather than ivory #F7F5EF.
- [ ] Wordmark: the A mark, bold tracked "AUVIRA" and an italic "Care". A final logo file (SVG) is needed.

## Imagery
- [ ] `{{PHOTO_SHOOT}}`: the site uses 15 AI-generated images made in Figma ("AUVIRA — Website Photography"). They are placeholders for a real Nairobi shoot with real staff and consent. Shot briefs are in `src/config/images.ts`.

## Integrations, legal, operations
- [ ] eTIMS route (direct vs integrator), with the accountant.
- [ ] ODPC registration, legal review of all policy pages, employment classification for cleaners.
- [ ] Competitor and keyword research (§18, §13.1): KEYWORD-MAP.md has intent → page only. No volumes have been gathered yet.
- [ ] **Legal documents** at `/legal/*` (terms, cancellation, privacy, cookies, applicant privacy, partner terms) are complete drafts written in AUVIRA's favour (24h claim windows, liability capped at the job price, re-clean as first remedy, 12-month non-solicitation with fee, mediation then Kenyan courts). The draft banner was removed at the owner's request; a review by a Kenyan advocate is still recommended.
- [ ] **Commission rate** (`COMMISSION_RATE`) and routing model (direct teams vs partners).
- [ ] **Durable database:** previews run on PGlite in `/tmp` and reset on cold start. Production needs `DATABASE_URL`.
- [x] Staff password change: Admin → Change password. A forgotten password is reset with `npm run create-admin`.
- [ ] Swahili content (flag `swahili` exists, off).
- [ ] Analytics: none installed. If added, it must be consent-based and listed in the cookie notice.
