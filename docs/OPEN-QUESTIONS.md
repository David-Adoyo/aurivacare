# Open questions

## Business tokens (src/config/business.ts)
All of these render as visible `{{TOKEN}}` pills until set. A build with `APP_ENV=production` fails while any required one is missing.

- [ ] `LEGAL_ENTITY`, `KRA_PIN`: registered name and PIN (footer, invoices)
- [ ] `DOMAIN`: `auvira.co.ke` is assumed, unconfirmed
- [ ] `PHONE`, `WHATSAPP`, `SUPPORT_EMAIL`, `SUPPORT_HOURS`
- [ ] `OFFICE_ADDRESS`: only if real and public
- [ ] `SERVICE_AREAS`: turns on the live out-of-area check in the booking panel
- [ ] `LAUNCH_SERVICES`: in production only these services book instantly; everything else goes to `/quote`. In preview every non-specialist service is bookable so the flow can be tested.
- [ ] `RATE_CARD`, `CANCELLATION_POLICY`, `DEPOSIT_POLICY`, `SUPPLIES_POLICY`
- [ ] `RECLEAN_PROMISE` (+ short form): the trust-strip item and `/our-promise` link stay hidden until set
- [ ] `INSURANCE_COVER`, `COMMISSION_MODEL`, `PAYBILL_OR_TILL`, `CARD_PROVIDER`, `LEAD_TIME_DAYS`, `CONFIRM_SLA`

## Design decisions to confirm
- [ ] **Four homepage sections** (masterplan says three). Chosen split: 1 Hero/booking/pathways · 2 Services · 3 Our standard (trust circles + project-quote CTA) · 4 Ecosystem (three audiences, FAQ, closing CTA). The masterplan's §1 and §20 acceptance tests need updating to "four".
- [ ] **Lime #F4F584 is the theme colour**, with midnight navy #101C2C (from the favicon) as its complement. The footer is midnight navy with lime accents; the logo swoosh is lime.
- [ ] Page background is white (reference) rather than ivory #F7F5EF.
- [ ] Wordmark uses the favicon's A mark with tracked capitals. A final logo file (SVG) is needed.

## Imagery
- [ ] `{{PHOTO_SHOOT}}`: the site uses 15 AI-generated images made in Figma ("AUVIRA — Website Photography"). They are placeholders for a real Nairobi shoot with real staff and consent. Shot briefs are in `src/config/images.ts`.

## Integrations, legal, operations
- [ ] eTIMS route (direct vs integrator), with the accountant.
- [ ] ODPC registration, legal review of all policy pages, employment classification for cleaners.
- [ ] Competitor and keyword research (§18, §13.1): KEYWORD-MAP.md has intent → page only. No volumes have been gathered yet.
- [ ] **Legal drafts** at `/legal/*` are structured drafts marked "Awaiting legal review". They need a Kenyan advocate.
- [ ] **Commission rate** (`COMMISSION_RATE`) and routing model (direct teams vs partners).
- [ ] **Durable database:** previews run on PGlite in `/tmp` and reset on cold start. Production needs `DATABASE_URL`.
- [ ] Staff password change and reset UI (today: `npm run create-admin` rotates a password).
- [ ] Swahili content (flag `swahili` exists, off).
- [ ] Analytics: none installed. If added, it must be consent-based and listed in the cookie notice.
