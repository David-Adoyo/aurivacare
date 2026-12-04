# QA and security

## What is tested
| Check | How | Result (4 Dec 2026) |
|---|---|---|
| Unit and integration | `npm test`: vitest over an in-memory Postgres (PGlite). Covers migrations and seed; booking state machine; pricing → acceptance → invoice; payment idempotency (duplicate callback, wrong amount, unknown request); partner masking and award; work-order evidence rules; permission matrix | 23/23 pass |
| Types and lint | `npx tsc --noEmit`, `npm run lint` | Clean |
| Production build | `npm run build` | Passes. Marketing pages are static; portals are request-time |
| End to end | `node tests/e2e-smoke.cjs` against a running server. Flow: guest books a deep clean → inline OTP → ops staff signs in (password + MFA) → prices it → customer accepts → invoice → M-Pesa simulator approves → invoice **Paid**. Also: support role blocked from payouts (403 + audit); partner sees the masked opportunity | Pass, no console errors |
| HTTP | Every public route 200; unknown path 404; portals without a session 307 → /login | Pass |

Still to do before launch: Lighthouse runs on the deployed preview, a screen-reader pass (NVDA and VoiceOver) on the booking wizard, and load testing of the callback endpoint.

## Controls
- **Authorisation:**
  - Staff routes and actions are checked server-side against the permission matrix, and denials are audited.
  - Portal queries are scoped to the session user.
  - Partners get client data only after award.
- **Sessions:**
  - Random 256-bit token in an HTTP-only, SameSite=Lax cookie (Secure in production); only its SHA-256 is stored.
  - Staff sessions last 10 hours, and revoking a role ends the user's sessions.
- **OTP:**
  - HMAC-hashed codes with a 10-minute TTL and at most 5 attempts.
  - Rate limited (5 per 15 minutes per target).
  - Codes are shown on screen only when not in production and no provider is configured.
- **Staff password:** scrypt hashes, a rate-limited login, and a generic error with no account enumeration.
- **Payments:**
  - The callback path carries an HMAC-derived secret, with an optional IP allow-list.
  - Every payload is logged; a conditional update makes processing idempotent; amounts must match exactly.
  - The handler always acknowledges, so Safaricom does not retry-storm.
- **Uploads:**
  - JPG, PNG, WebP and PDF only, checked by magic bytes as well as MIME type; size-capped.
  - Stored privately and served via 5-minute signed URLs with `nosniff` and a sandbox CSP.
  - There is a hook for a malware scanner.
- **Headers:** CSP, `frame-ancestors 'none'`, X-Frame-Options DENY, nosniff, a strict Referrer-Policy and a Permissions-Policy. HSTS and `upgrade-insecure-requests` apply on Vercel and in production.
- **Privacy:**
  - Customer contact details are masked for support until they are revealed with a reason, which is logged.
  - Customers can export their data as JSON and request deletion.
  - Applicant data is visible only to recruitment staff and super admins.
- **Open redirects:** `next` parameters are restricted to same-site paths.
- **Forms:**
  - Zod validation runs on both client and server.
  - The contact form has a honeypot.
  - Server actions are origin-checked by Next.js.
- **Known gaps:**
  - The CSP allows `'unsafe-inline'` for scripts (needed by Next without nonces).
  - There is no CAPTCHA (rate limits only).
  - There is no malware scanner yet.
  - The PGlite fallback is not durable on serverless.
