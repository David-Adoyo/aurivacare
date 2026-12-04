# AUVIRA

Premium cleaning and property-care platform for Nairobi. See `AUVIRA-Masterplan` for scope, and:
`ARCHITECTURE.md` · `DESIGN-SYSTEM.md` · `OPEN-QUESTIONS.md`.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # APP_ENV=production enforces business tokens
```

Business facts live in `src/config/business.ts`. Unset values show as `{{TOKEN}}` pills outside production.
