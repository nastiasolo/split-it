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

## Deployment

Production runs on Supabase (database, login, Realtime) and Vercel (static hosting). The
step-by-step guide, including every manual setting, is in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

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
  features/      Feature modules (auth, trips, invitations, expenses, balances, realtime, pwa…)
  components/
    ui/          Reusable building blocks (Button, Card, Input, Amount…)
    layout/      App shell and trip tab navigation
  lib/           Framework-free helpers: env, Supabase client, errors, formatting
  test/          Test setup, render helper and fixtures (test-only data)
docs/            Planning and setup documentation (Supabase: docs/SUPABASE.md)
supabase/        Migrations, database tests, demo seed, email templates, local config
scripts/         Code generators (currency list, SQL money parity tests)
```

## Installable app, live updates and offline behaviour

- **Install:** in Chrome/Edge use *Install app* in the address bar; on iPhone use Safari →
  Share → *Add to Home Screen*. The service worker is only built by `npm run build`
  (try it with `npm run build && npm run preview`); `npm run dev` never registers one.
- **Updates:** when a new version is deployed, the app shows *A new version of Split It is
  available* with a **Reload** button. It never reloads on its own, so nothing typed is lost.
- **Live updates:** trip screens refresh automatically when another member adds, edits or
  deletes an expense, or when members change (Supabase Realtime; see docs/SUPABASE.md).
- **Offline:** the app itself opens without a connection, and screens you've already loaded
  stay visible, with a banner explaining you're offline. **Changes made while offline are not
  queued or synced later.** Saving fails straight away with a clear message, and data
  refreshes automatically when the connection returns.
- **Icons:** sources are `public/icons/icon.svg` and `public/icons/maskable.svg`; the PNGs next
  to them are exported from these (192 and 512 px, maskable 512 px, Apple touch icon 180 px
  without transparency). Re-export them if the SVGs change.
- `npm audit` reports moderate issues in `glob`/`minimatch` pulled in by `vite-plugin-pwa`'s
  build tooling (workbox-build). They only run at build time, never in the browser; the
  suggested "fix" downgrades the plugin, so it's left as is until upstream updates.

