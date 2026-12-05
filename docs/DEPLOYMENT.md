# Deployment

## Vercel
1. In Vercel: **Add New → Project → Import** `David-Adoyo/aurivacare`. Framework preset: Next.js. There's no build override.
2. Add the environment variables below, then deploy.
3. Without `DATABASE_URL` a preview still works. It uses embedded PGlite in `/tmp`, which is **reset whenever the function cold-starts**: fine for a demo, never for production.

## Supabase (project `auriva`, eu-north-1)
- **Database:** Vercel connects through the Supavisor *transaction* pooler (`aws-1-eu-north-1.pooler.supabase.com:6543`, user `postgres.<ref>`), because the direct `db.<ref>.supabase.co` host is IPv6-only. The client sets `prepare: false`, as transaction pooling requires.
- **Migrations** (`drizzle/`) run on the app's first connection. `0001_rls_lockdown` enables row-level security on every table and revokes `anon`/`authenticated` access, so the publishable key and the Data API cannot read or write app data. The app connects as the owner and is unaffected. **Any new table needs the same treatment in its migration.**
- **Storage:** the private bucket `private` (JPG, PNG, WebP and PDF, up to 10 MB) is also created by `0001`. The server uses the project's secret key (`SUPABASE_SERVICE_ROLE_KEY`). Files are never public; users get 5-minute signed app URLs.
- Supabase Auth is not used: the app has its own sessions and OTP.

## Environment variables
| Variable | Needed for | Notes |
|---|---|---|
| `APP_ENV` | production | `production` turns on indexing and hides demo accounts and sandbox codes. Missing business details are hidden on the site and listed in Admin |
| `AUTH_SECRET` | always in production | ≥32 random characters (`openssl rand -base64 48`). It signs OTPs, file URLs and the M-Pesa callback path |
| `DATABASE_URL` | production | Postgres connection string (Supabase "transaction pooler" URL or Neon). Migrations run automatically on first connection |
| `PUBLIC_BASE_URL` | production | e.g. `https://auvira.co.ke`. Used for the callback URL, canonical links and the sitemap |
| `MPESA_ENV`, `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY`, `MPESA_TILL` | live M-Pesa | Without these, payments use the built-in simulator (preview only) |
| `MPESA_ALLOWED_IPS` | optional | Comma-separated Safaricom callback IPs |
| `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID` | SMS | Africa's Talking |
| `RESEND_API_KEY`, `EMAIL_FROM` | email | Resend, with a verified domain |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET` | file uploads in production | A private bucket. Otherwise files go to local disk (ephemeral on Vercel) |
| `ETIMS_API_KEY` | eTIMS API | Until set, finance exports a CSV from Admin → Invoices |
| `VAT_REGISTERED` | tax | `true` adds 16% VAT to invoices |
| `COMMISSION_RATE` | payouts | e.g. `0.15` |
| Business details (phone, policies, launch services…) | content | Not env vars: edited in Admin → Settings and stored in `business_settings` |

## Daraja go-live checklist
1. Create the app on the Safaricom developer portal and test in sandbox (`MPESA_ENV=sandbox`).
2. Callback URL: the app derives it as `PUBLIC_BASE_URL/api/payments/mpesa/callback/<secret>`. It is logged in Admin → Payments.
3. Apply for go-live with the business's till or paybill, then set `MPESA_ENV=production` and the live keys.
4. A scheduled reconcile is recommended: finance can also press **Query status** on any pending payment.

## First production run
1. Create the first super admin. With `SEED_DEMO` unset and `APP_ENV=production`, nothing is seeded. Run `DATABASE_URL=… AUTH_SECRET=… npm run create-admin -- you@domain "Your Name"` from a trusted machine. It prints a random password (re-run to rotate); MFA codes go to that email (Resend must be configured).
2. Sign in at `/login?as=staff`, change the password (Admin → Change password), then fill in Admin → Settings: business details, instant-booking services, rate card and coverage areas.

## Branded documents
- Quotations: Admin → Quotes → a request → Build quotation (line items, deposit, scope, exclusions, terms). Numbered `AUV-QUO-YYYY-00001`; the customer gets a notification and can view, print or save it as a PDF from their account. Accepting creates an invoice with the same lines.
- Invoices: `/documents/invoice/<id>` (customer or finance staff), with a PAID stamp once settled.
- Letters: Admin → Letter templates. Edit wording, preview, reset. Letters open from bookings, quotes, complaints, applications and partners with fields filled from the record; general letters (introduction, blank letterhead) open on their own.
- PDFs come from the browser's print dialog ("Download PDF / Print"), sized for one A4 page.
- Access: `/documents/*` needs a session; quotations/invoices check ownership or staff permission; letters need the `letters` permission plus the record's own permission. Tables `quote_lines` and `letter_templates` (migration 0003) have RLS on, with anon/authenticated revoked.

## Accounts and super administrators
- Admin → System → Accounts & roles lists every account (staff, customers, partners, applicants, employees) with search. Opening one shows its details, linked bookings, quotes, partner company, applications and recent activity; super admins can add or remove staff roles and sign the account out everywhere. Viewing accounts is audit-logged.
- Staff accounts (Finance, Operations, Support, etc.) are created under Accounts & roles → Staff.
- At most **2 super administrators** can exist. The app hides the option once two exist, and a database trigger (migration 0004) refuses a third from any route, including `npm run create-admin` and direct SQL. To replace one, remove the role from an existing super admin first.

## Regular cleaning contracts
- Customers request a contract at `/regular-cleaning` (service, property, how often, days, term of 3/6/12 months, start date, and who will be on site). Requests show as "Contract requests" on the admin dashboard.
- Operations prices it in Admin → Operations → Cleaning contracts: price per visit, schedule, scope and any extra terms. "Send contract" numbers it (`AUV-CON-YYYY-NNNNN`) and the customer reviews the PDF and accepts online by typing their name.
- Once active, Operations schedules visits (1–8 weeks at a time); each visit is a normal booking linked to the contract. Finance (or a super admin) issues one invoice per month for that month's visits; a month cannot be invoiced twice.
- Pausing, cancelling or ending a contract cancels its future scheduled visits. Cancel and end need a reason.
- Standard terms and notice days are in Admin → Settings → Quotations and letters (`CONTRACT_TERMS`, `CONTRACT_NOTICE_DAYS`).
- One-time bookings now require the customer to confirm that they, or a named person they trust (name and mobile), will be at the property for the whole visit. Staff see this as "On site" on the booking.
- Migration `0005_contracts_onsite` adds the `cleaning_contracts` table (RLS on) and the new booking and invoice columns; it applies on the first request after deploy.

## Staff sign-in
Staff sign-in is not linked anywhere on the public site. The team signs in at `/admin`, which redirects to the staff sign-in page (`/login?as=staff`). Bookmark it. The public "Log in" menu and page offer only customer, partner and applicant sign-in and sign-up.

## Domain: auvira.co.ke
The Vercel project is named `auvira`. `auvira.co.ke` and `www.auvira.co.ke` (which redirects to `auvira.co.ke`) are added to it; `aurivacare.vercel.app` keeps working. (`auvira.vercel.app` belongs to another Vercel account, so it cannot be used.) To make the domain live, add these records at the DNS host for auvira.co.ke:

| Type | Name | Value |
|---|---|---|
| A | `@` | `216.198.79.1` |
| CNAME | `www` | `94b08e43a6255231.vercel-dns-017.com.` |

Vercel issues the HTTPS certificate on its own once the records resolve. Then set `PUBLIC_BASE_URL=https://auvira.co.ke` in Vercel if it is not already the default.

## Email addresses
- support@auvira.co.ke (customer support; printed on documents) and info@auvira.co.ke (general enquiries) are shown on the site. They are edited in Admin → Settings → Contact.
- The mailboxes are not set up yet: until they are, mail sent to them is lost. Create them with the email host for auvira.co.ke (its MX records go in the same DNS zone as above).
- To send email from the platform (sign-in codes, invoices), verify auvira.co.ke in Resend and set `EMAIL_FROM`, e.g. `AUVIRA <no-reply@auvira.co.ke>`, with `RESEND_API_KEY` in Vercel.

## All DNS records for auvira.co.ke
Resend domain `auvira.co.ke` (eu-west-1) is created; `EMAIL_FROM=AUVIRA <no-reply@auvira.co.ke>` is set in Vercel. `RESEND_API_KEY` (send-only key for auvira.co.ke, named "AUVIRA platform (Vercel)" in Resend) is stored in Vercel as a sensitive variable. `EMAIL_SENDING=paused` keeps email simulated (sign-in codes stay on screen in previews) until Resend shows the domain as verified; then delete `EMAIL_SENDING` in Vercel and redeploy. Sending before verification would fail and lock staff out of two-step sign-in.

| Purpose | Type | Name | Value |
|---|---|---|---|
| Website | A | `@` | `216.198.79.1` |
| Website | CNAME | `www` | `94b08e43a6255231.vercel-dns-017.com.` |
| Resend DKIM | TXT | `resend._domainkey` | the `p=MIGf…` key shown in Resend → Domains → auvira.co.ke |
| Resend SPF | CNAME | `rsend` | `rsend-euw1.forge.rmta.net` |
| Resend SPF | CNAME | `send` | `send.forge.rmta.net` |
| DMARC | TXT | `_dmarc` | `v=DMARC1; p=none;` |
| Mailboxes | MX (and SPF TXT) | `@` | from the mailbox provider used for support@ and info@ |

## Automatic pricing
- Engine: `src/lib/pricing.ts` (shared by the booking form and the server). Price = (cleaner-hours × cost per hour + supplies) × (1 + margin), plus add-ons, travel zone fee and weekend surcharge, rounded up, never below the service minimum.
- Cleaner-hours come from the service rule: base hours + hours per bedroom/bathroom, or m² ÷ m²-per-hour, or hours per sofa seat; × condition (light/normal/heavy) and × empty-property factor.
- Ordinary jobs are priced **instantly** (booking goes straight to "quoted" for the customer to accept). Heavy condition, jobs over the instant limits, commercial/construction premises and services without "Instant" get an **estimate** that staff confirm on the booking page, where the breakdown and the reason are shown.
- Contracts: the admin contract page suggests a price per visit (one-time price less the frequency discount).
- All numbers are **starter values**, edited in Admin → System → Pricing (stored in `pricing_config`), with a "Try a price" calculator, a reset, and a report comparing estimated and actual visit length once teams check in and out.
- Migration `0006_pricing` adds `pricing_config` and booking columns (`condition`, `empty_property`, `seats`, `price_breakdown`, `price_source`). The old per-service rate card in Settings is replaced by this page.
