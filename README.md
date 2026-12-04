# AUVIRA CARE

Premium cleaning and property-care platform for Nairobi: a public website, customer booking and quotes with M-Pesa, a partner marketplace, recruitment, and an 8-role admin area.

```bash
npm install
npm run dev                         # http://localhost:3000 (embedded PGlite DB, demo seed)
npm test                            # vitest (PGLITE_DIR=memory)
npm run lint
APP_ENV=production npm run build    # fails while required business tokens are missing
```

Preview accounts (local and preview only; never seeded when `APP_ENV=production`) are listed on `/login`. Every code is shown on screen while no SMS or email provider is connected.

| Doc | What it covers |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, layout, data flow, key decisions |
| [docs/SCHEMA.md](docs/SCHEMA.md) | Tables and state machines |
| [docs/PERMISSIONS-MATRIX.md](docs/PERMISSIONS-MATRIX.md) | Role × resource × action (generated) |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Vercel, Postgres, environment variables, Daraja |
| [docs/QA-SECURITY.md](docs/QA-SECURITY.md) | What was tested and how; security controls |
| [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md) | Tokens, components, contrast |
| [docs/KEYWORD-MAP.md](docs/KEYWORD-MAP.md) | Search intent → page |
| [docs/OPEN-QUESTIONS.md](docs/OPEN-QUESTIONS.md) | Decisions and facts the business must supply |

Business facts live in `src/config/business.ts`. Unset values show as `{{TOKEN}}` pills outside production.
