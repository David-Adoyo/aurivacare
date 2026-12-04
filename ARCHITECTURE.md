# Architecture

## Repository inspection (Rule 0.7)
`github.com/David-Adoyo/aurivacare` was **empty** (no commits) on 4 Dec 2026. Nothing to preserve; fresh build per §15.

## Stack (so far)
- Next.js 16.5 (App Router, Turbopack, **Cache Components** + Partial Prefetching enabled), React 19, TypeScript.
- Tailwind CSS 4 (CSS-first `@theme` in `src/app/globals.css`).
- Fonts: Fraunces + Manrope via `next/font/google` (self-hosted at build).
- Not yet added: Supabase (DB, auth, RLS, storage), Resend, Africa's Talking, Daraja, Sentry. These arrive in Phases 1 and 3.

## Layout
```
src/config/business.ts   business tokens + production guard
src/config/services.ts   8 families, services, popular chips, area suggestions
src/config/images.ts     image slots with shot briefs
src/components/layout/   Header, Footer, StickyBar
src/components/home/     BookingPanel, StandardsCircles
src/components/ui/       T, Notch, PhotoSlot, Wordmark, icons, Reveal
src/app/page.tsx         homepage (4 sections)
```

## Notes
- With Cache Components, `new Date()` cannot run during prerender: the footer year is a `"use cache"` component; the booking date minimum is set client-side after mount.
- The homepage is fully static (`○`). The booking panel is the only early-hydrating island; the FAQ uses native `<details>`.
- The booking panel is a GET form (works without JS) carrying `service`, `q`, `area`, `date`, `flexible` and `property` into `/book` or `/quote`.
- Non-production deployments are `noindex` (`APP_ENV !== "production"`).
