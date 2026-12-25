# Split It

**Split trips, not friendships.** Split It is an installable web app for sharing travel costs
with friends. Add expenses in any currency, see who owes whom, and settle up in just a few
payments.

**Live app:** [split-it-trip.vercel.app](https://split-it-trip.vercel.app) (sign up with any
email address; there's no password)

<p align="center">
  <img src="docs/screenshots/01-dashboard.png" width="200" alt="Dashboard with trip cards" />
  <img src="docs/screenshots/02-trip-overview.png" width="200" alt="Trip overview with total and your balance" />
  <img src="docs/screenshots/03-add-expense.png" width="200" alt="Adding an expense in Thai baht with an automatic exchange rate" />
  <img src="docs/screenshots/04-settle-up.png" width="200" alt="Suggested transfers to settle the trip" />
</p>
<p align="center">
  <img src="docs/screenshots/05-expense-history.png" width="200" alt="Expense details with split and change history" />
  <img src="docs/screenshots/06-invite.png" width="200" alt="Inviting friends with a short code" />
  <img src="docs/screenshots/07-dark-mode.png" width="200" alt="Trip overview in dark mode" />
  <img src="docs/screenshots/08-login.png" width="200" alt="Passwordless login screen" />
</p>

## What it does

- **Trips with friends:** create a trip and invite people with a link, a short code
  (`DHFP-TM4A`) or by email. Everyone logs in before joining.
- **Any currency:** pay in Thai baht, Danish kroner or euros (155 currencies). The exchange rate
  for the expense's date fills in automatically (or enter your own), and each expense keeps
  the rate it was saved with.
- **Fair splits:** split equally between some or all people, or enter exact amounts. Shares
  always add up to the total, to the last øre.
- **Who owes whom:** live balances for everyone, plus a **short list of payments** that settles
  the whole trip (a group of 4 never needs more than 3). One tap copies a summary to
  paste into the group chat.
- **Shared wishlist:** collect what everyone wants to see and do on the trip, with notes and
  links, and tick things off together.
- **Full history:** every edit and deletion is recorded: who changed what, from what, to what.
- **Live updates:** when a friend adds an expense, it appears on your screen within a second,
  with no reload.
- **Feels like an app:** install it on your phone's home screen, open it offline, and use it in
  light or dark mode.
- **No passwords:** log in with a 6-digit code or a one-tap link, sent in the same email.

## Engineering highlights

### Money is exact, everywhere
- **No floating point.** Amounts are integers in minor units (`bigint` in TypeScript and in
  Postgres). Exchange rates are exact decimals (`numeric(20,10)`), so a rate like `0.20371`
  stays exactly that instead of becoming `0.2037099999…`.
- **Splits always add up.** Rounding uses round-half-away-from-zero, and leftover cents go out
  with the *largest remainder method*, broken by a deterministic tie-break. 100.00 split three
  ways is 33.34 + 33.33 + 33.33, the same way every time. ([`src/lib/money`](src/lib/money))
- **One algorithm, two languages, proven identical.** The same maths runs in TypeScript (for
  instant previews) and in SQL (for the stored values). A shared file of test cases,
  [`test-vectors.json`](src/lib/money/test-vectors.json), runs against both, and the SQL
  tests are generated from it, so the two implementations can't drift apart.

### The database is the source of truth
- The browser sends only **what the person typed**. A Postgres function recalculates the
  conversion and every share, so a modified client can't save wrong numbers.
  ([`expense functions`](supabase/migrations/20261211000005_expense_functions.sql))
- **Optimistic concurrency:** each edit carries the version it was based on. If a friend
  changed the expense in the meantime, the save is refused instead of silently overwriting
  their change.
- **Append-only audit log**, written in the same transaction as each change. Deletes are soft,
  so history is never lost.

### Security by default
- **Row Level Security on every table.** Clients can't write money tables directly at all;
  every change goes through validated server functions. Balances are computed by SQL functions
  that run with the caller's own rights, so RLS applies inside them too.
- **Invitation secrets are stored only as SHA-256 hashes** (shown once). They expire, and
  failed join attempts are rate-limited, so codes can't be guessed.
- **Privacy:** fellow travellers see your display name, never your email address.
- **Tested like an attacker would try:** 268 database tests (pgTAP) cover trip isolation,
  owner-only actions, read-only archived trips and an immutable audit log. Before launch, the
  same attacks were also run against the real REST API with real logins.
- **Hardened frontend:** a strict Content-Security-Policy (no `eval`, no inline scripts except
  one hash-pinned theme script, no framing), `no-referrer` so invite links never leak, and a
  build step that **refuses to build** if a secret Supabase key ends up in a browser variable.

### Realtime, offline and honest about it
- Live updates use **Supabase Realtime**, which also enforces RLS: you only hear about trips you
  belong to. Bursts of changes are debounced into a single refresh, and the app catches up
  automatically after a dropped connection.
- **Installable PWA** with a precached app shell: it opens offline and keeps already-loaded
  screens visible, with a clear banner. Saving offline **fails fast with an honest message**
  instead of pretending to sync later. Data refreshes when the connection returns.
- New versions show a **"Reload" prompt** instead of reloading on their own, so a half-typed
  expense is never lost.

### Built to be maintained
- **TypeScript strict** throughout (including `noUncheckedIndexedAccess`). Database types are
  generated from the real schema.
- **365 unit and component tests** (Vitest + Testing Library), **268 database tests** (pgTAP),
  and end-to-end runs in a real browser with two users.
- **Lazy-loaded routes** and split vendor chunks keep the first load small.
- Accessible forms (real labels and ARIA), British English formatting (`14 Dec 2026`), and a
  hand-tuned lime/violet/ink design system with a dark mode that never flashes white.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser / installed PWA"]
    UI["React 19 + TanStack Query"]
    SW["Service worker<br/>(app shell cache)"]
  end
  subgraph Supabase
    Auth["Auth<br/>(email code + link)"]
    API["REST API"]
    DB[("Postgres<br/>RLS · SQL functions · audit log")]
    RT["Realtime"]
  end
  UI -- "inputs only" --> API --> DB
  DB --> RT
  RT -- "live changes (RLS-filtered)" --> UI
  UI --> Auth
  UI -- "exchange rates" --> FX["Frankfurter API"]
  Vercel["Vercel<br/>(static hosting + security headers)"] -. serves .-> Browser
```

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7 |
| Data and forms | TanStack Query v5, React Hook Form, Zod |
| Backend | Supabase: Postgres, Row Level Security, SQL functions, Auth, Realtime |
| PWA | vite-plugin-pwa (Workbox) |
| Testing | Vitest, Testing Library, pgTAP, headless Chrome end-to-end runs |
| Hosting | Vercel (frontend) and Supabase (backend) |
| Exchange rates | [Frankfurter](https://frankfurter.dev) (free, no API key) |

Design decisions and the original plan are in [docs/PHASE-1-PLAN.md](docs/PHASE-1-PLAN.md).

---

## Running it locally

Needs Node.js and Docker Desktop (for the local Supabase stack).

```bash
npm install
npx supabase start           # local database + auth in Docker, with demo trips
cp .env.example .env.local   # then fill in the local values (see docs/SUPABASE.md)
npm run dev                  # http://localhost:5173
```

Log in as a demo traveller such as `anna@example.com`. Login emails are caught locally by
Mailpit at http://127.0.0.1:54324 (details in [docs/SUPABASE.md](docs/SUPABASE.md#demo-data-local-only)).

## Deployment

Production runs on Supabase (database, login, Realtime) and Vercel (static hosting).
Every manual step is in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), including email (SMTP)
setup, security headers and a post-launch checklist.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm run check` | Typecheck + lint + tests (run before every commit) |
| `npm test` / `npm run test:watch` | Unit and component tests (Vitest) |
| `npm run build` / `npm run preview` | Production build; preview it locally with production security headers |
| `npm run db:reset` | Rebuild the local database from migrations and reload demo data |
| `npm run db:test` | Database security tests (pgTAP) |
| `npm run db:types` | Regenerate database TypeScript types |
| `node scripts/generate-money-parity-tests.mjs` | Regenerate the SQL money tests after editing `src/lib/money/test-vectors.json` |

## Project structure

```
src/
  app/           App root, router, React Query client, theme provider
  routes/        One component per page
  features/      Feature modules: auth, trips, invitations, expenses, balances, wishlist, realtime, pwa
  components/    Reusable UI building blocks and layouts
  lib/           Framework-free helpers: money maths, exchange rates, formatting, errors
supabase/        Migrations, database tests, demo seed, email template
scripts/         Code generators and build-time checks
docs/            Plan, Supabase setup, deployment guide, screenshots
```

## Notes

- **Offline:** the app opens and shows loaded data without a connection, but changes made
  offline are **not** queued or synced later. This is deliberate, and the app says so.
- **Invitation emails** create the invitation and give the owner a link to send; sending them
  automatically needs an email provider and a server-side function (planned).
- **PWA icons** are exported from `public/icons/icon.svg` and `maskable.svg`.
  Re-export the PNGs if the SVGs change.
- `npm audit` reports moderate issues in build-time tooling of `vite-plugin-pwa` (workbox-build).
  It never runs in the browser, and the suggested fix downgrades the plugin.
