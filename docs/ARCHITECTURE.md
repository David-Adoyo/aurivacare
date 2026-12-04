# Architecture

## Stack
- **Next.js 16.5** App Router with Cache Components and Partial Prefetching, React 19, TypeScript, Tailwind CSS 4.
- **Drizzle ORM** over **Postgres** when `DATABASE_URL` is set (Supabase/Neon), otherwise **PGlite** (embedded Postgres in WASM) at `.data/pglite`, or `/tmp` on Vercel, which is ephemeral. Migrations live in `drizzle/` and run on first connection.
- **Auth:** our own sessions (HTTP-only cookie holding a random token; only its SHA-256 is stored).
  - Customers, partners and applicants sign in with a one-time code by SMS or email.
  - Staff sign in with a password plus a second-step code (MFA), on 10-hour sessions.
- **Integrations, each behind a provider interface with a sandbox fallback:**
  - Daraja STK Push (`src/server/payments/provider.ts`)
  - Africa's Talking SMS and Resend email (`src/server/notify`)
  - eTIMS: CSV export now, API once `ETIMS_API_KEY` is set
  - Supabase Storage or local disk for private files (`src/server/storage`)

## Layout
```
src/config/            business tokens (+ production guard), services, images
src/content/           service copy, guides, legal drafts
src/server/db/         schema, client, demo seed
src/server/auth/       sessions, OTP, permissions matrix, guard
src/server/services/   domain logic: commerce, partners, recruitment (pure server functions, unit-tested)
src/server/actions/    server actions (validate → authorise → call service → ActionState)
src/app/               routes: public site, /book, /quote, /account, /partners/app, /careers/app, /admin
src/proxy.ts           portal redirects without a session + admin-managed redirects
tests/                 vitest: db, commerce, partners, permissions
```

## Request flow
1. Forms post to server actions. Zod schemas in `src/lib/schemas.ts` are shared by client (step validation) and server (authoritative).
2. Actions authorise first (`requireStaff(resource, action)` or session ownership), then call a domain service, then return `ActionState`.
3. Domain errors (`DomainError`) become friendly messages; permission failures are audited.

## Key decisions
- **Guests can book or request a quote without an account.** The last step sends a code to their phone and the same form verifies it, then signs them in.
- **Payments are idempotent.**
  - A payment moves from `pending` with a conditional update. The amount must match exactly.
  - Every callback is stored in `payment_events`, and a replay is a no-op.
  - The callback URL contains an HMAC-derived secret and can be IP-allow-listed.
- **Partners never see client identity before award.** `MaskedOpportunity` has no client fields; `opportunityForPartner` adds them only for the awarded partner.
- **Status changes use optimistic concurrency** (`where status = expected`), so two staff cannot double-transition a record.
- **Invoice numbers come from a transactional counter** (`AUV-INV-YYYY-00001`).
- **Forms never lose input.** Forms submit through `submitKeepingValues`, which avoids React's automatic reset, so multi-round flows such as inline OTP keep what was typed.
- **Pages that read the session are request-time** (`connection()`), never prerendered. Marketing pages are static.
