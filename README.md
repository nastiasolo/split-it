# Split It

Travel expense sharing PWA — React + TypeScript + Vite + Tailwind + Supabase.
Architecture and decisions: [docs/PHASE-1-PLAN.md](docs/PHASE-1-PLAN.md).

## Getting started

```bash
npm install
cp .env.example .env.local   # Supabase values are only needed from Phase 4
npm run dev                  # http://localhost:5173
```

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

## Project structure

```
src/
  app/           App root, router, React Query client, theme provider
  routes/        One component per page
  features/      Feature modules (trips, expenses, balances…) — from Phase 3
  components/
    ui/          Reusable building blocks (Button, Card, Input, Amount…)
    layout/      App shell and trip tab navigation
  lib/           Framework-free helpers: env, Supabase client, errors, formatting
  test/          Test setup
docs/            Planning and setup documentation
```
