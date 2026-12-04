# Open questions

## Business tokens (src/config/business.ts)
All of these render as visible `{{TOKEN}}` pills until set. A build with `APP_ENV=production` fails while any required one is missing.

- [ ] `LEGAL_ENTITY`, `KRA_PIN`: registered name and PIN (footer, invoices)
- [ ] `DOMAIN`: `auvira.co.ke` is assumed, unconfirmed
- [ ] `PHONE`, `WHATSAPP`, `SUPPORT_EMAIL`, `SUPPORT_HOURS`
- [ ] `OFFICE_ADDRESS`: only if real and public
- [ ] `SERVICE_AREAS`: turns on the live out-of-area check in the booking panel
- [ ] `LAUNCH_SERVICES`: until set, **every** service routes to `/quote`, not `/book`
- [ ] `RATE_CARD`, `CANCELLATION_POLICY`, `DEPOSIT_POLICY`, `SUPPLIES_POLICY`
- [ ] `RECLEAN_PROMISE` (+ short form): the trust-strip item and `/our-promise` link stay hidden until set
- [ ] `INSURANCE_COVER`, `COMMISSION_MODEL`, `PAYBILL_OR_TILL`, `CARD_PROVIDER`, `LEAD_TIME_DAYS`, `CONFIRM_SLA`

## Design decisions to confirm
- [ ] **Four homepage sections** (masterplan says three). Chosen split: 1 Hero/booking/pathways · 2 Services · 3 Our standard (trust circles + project-quote CTA) · 4 Ecosystem (three audiences, FAQ, closing CTA). The masterplan's §1 and §20 acceptance tests need updating to "four".
- [ ] **Lime is now the theme colour**; evergreen is retained as the deep surface (hero, customer panel). The footer is lime instead of the masterplan's evergreen.
- [ ] Page background is white (reference) rather than ivory #F7F5EF.
- [ ] Wordmark is a placeholder (tracked capitals + lime dot). A designed logo is needed.

## Imagery
- [ ] `{{PHOTO_SHOOT}}`: no photography yet. Stock hosts are blocked from the build environment and the Higgsfield account has 0 credits, so every image is a labelled tonal placeholder. Shot briefs are in `src/config/images.ts`; drop files in `public/images/` and set `src`.

## Integrations, legal, operations
- [ ] Out-of-area lead capture is **simulated** in the UI until Phase 3 storage exists.
- [ ] eTIMS route (direct vs integrator), with the accountant.
- [ ] ODPC registration, legal review of all policy pages, employment classification for cleaners.
- [ ] Competitor and keyword research (§18, §13.1) beyond the design reference is still to do.
