# Split It

Travel expense sharing PWA — React + TypeScript + Vite + Tailwind + Supabase.
Architecture and decisions: [docs/PHASE-1-PLAN.md](docs/PHASE-1-PLAN.md).

## Getting started

```bash
npm install
npx supabase start           # local database + auth (needs Docker Desktop)
cp .env.example .env.local   # then fill in the local values (see docs/SUPABASE.md)
npm run dev                  # http://localhost:5173 — login codes arrive in Mailpit: http://127.0.0.1:54324
```

Log in as a demo traveller such as `anna@example.com` (see [docs/SUPABASE.md](docs/SUPABASE.md#demo-data-local-only)).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm run typecheck` | TypeScript check (strict) |
| `npm run lint` | Lint with oxlint |
| `npm test` | Run unit tests once (Vitest) |
| `npm run test:watch` | Re-run tests on file changes |
| `npm run check` | Typecheck + lint + tests — run before every commit |
| `npm run build` | Production build into `dist/` |
| `npm run db:reset` | Rebuild the local database from migrations and load demo data |
| `npm run db:test` | Database security tests (pgTAP) |
| `npm run db:types` | Regenerate database TypeScript types |
| `node scripts/generate-money-parity-tests.mjs` | Regenerate the SQL money tests after editing `src/lib/money/test-vectors.json` |

## Project structure

```
src/
  app/           App root, router, React Query client, theme provider
  routes/        One component per page
  features/      Feature modules (auth, trips, invitations, expenses, balances…)
  components/
    ui/          Reusable building blocks (Button, Card, Input, Amount…)
    layout/      App shell and trip tab navigation
  lib/           Framework-free helpers: env, Supabase client, errors, formatting
  test/          Test setup, render helper and fixtures (test-only data)
docs/            Planning and setup documentation (Supabase: docs/SUPABASE.md)
supabase/        Migrations, database tests, demo seed, email templates, local config
scripts/         Code generators (currency list, SQL money parity tests)
```
