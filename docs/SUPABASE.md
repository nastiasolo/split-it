# Supabase setup

## Local development (daily use)

Requires Docker Desktop running.

| Command | What it does |
| --- | --- |
| `npx supabase start` | Start the local stack (first run downloads images) |
| `npx supabase stop` | Stop it (data is kept) |
| `npm run db:reset` | Rebuild the local database from `supabase/migrations/` (deletes local data) |
| `npm run db:test` | Run the database security tests (`supabase/tests/database/`) |
| `npm run db:types` | Regenerate `src/types/database.ts` after changing the schema |

Local URLs:
- App API: http://127.0.0.1:54321
- **Studio** (browse tables, run SQL): http://127.0.0.1:54323
- **Mailpit** (all emails sent locally land here — read your login codes here): http://127.0.0.1:54324

`.env.local` points the app at the local stack. The local keys are public demo values.

### Demo data (local only)
`npm run db:reset` also loads `supabase/seed.sql`: four demo travellers and three trips
(Thailand Winter with expenses in DKK/THB/EUR, Italy Summer Trip, archived Prague Weekend).
Log in as any of them; the code arrives in Mailpit:

| Email | Owns |
| --- | --- |
| `anna@example.com` | Thailand Winter |
| `peter@example.com` | Prague Weekend (archived) |
| `maria@example.com` | Italy Summer Trip |
| `jonas@example.com` | — (member of Thailand and Italy) |

To try invitations, log in as Anna in one browser and as Jonas in a private window.
The seed is never pushed to the hosted project (`db push` only applies migrations).

The local auth config allows only **2 emails per hour** (`auth.rate_limit.email_sent`), the
same as Supabase's built-in sender. If you hit the limit while testing, raise it in
`supabase/config.jsonc` and run `npx supabase stop && npx supabase start`.

### Changing the database
1. Add a new file in `supabase/migrations/` named `YYYYMMDDHHMMSS_description.sql`. Never edit a migration that has already been applied to the hosted project.
2. `npm run db:reset` → `npm run db:test` → `npm run db:types`.

## Hosted project (needed before deployment — Phase 9)

1. In the [Supabase dashboard](https://supabase.com/dashboard) create a project. Pick a region close to your users (e.g. Frankfurt/Stockholm for Denmark). Save the database password in a password manager.
2. Link and push the schema from this folder:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
3. **Authentication → URL Configuration**: set *Site URL* to the production URL (e.g. `https://split-it.vercel.app`) and add it to *Redirect URLs*.
4. **Authentication → Email Templates**: for both *Magic Link* and *Confirm signup*, use the subject "Your Split It login code" and paste `supabase/templates/login.html`. (Local templates in `config.jsonc` are not uploaded automatically.)
5. **Authentication → Providers → Email**: keep email enabled; set the OTP expiry to 600 seconds.
6. **Custom SMTP (required for real use).** Supabase's built-in email sender is for testing only and allows just a few emails per hour. Create an account with an email provider (e.g. Resend, Postmark, Brevo), verify your sending domain, and enter its SMTP details under *Project Settings → Authentication → SMTP Settings*. No credentials are stored in this repository.
7. **Project Settings → API**: copy the *Project URL* and the *publishable (anon) key* into Vercel environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
   - Never copy the *secret / service_role* key into Vercel or any `VITE_` variable.

## Email invitations

Owners can invite someone by email address. Today this **creates the invitation but does not
send an email**:
- The owner gets the invitation link right away and sends it themselves (copy / share).
- When the invited person logs in with that email address, the invitation appears on their
  dashboard with a *Join* button. Nobody else can use it, even with the link.

Sending invitation emails automatically needs an email provider and a server-side sender
(e.g. a Supabase Edge Function or Database Webhook that calls the provider's API with a secret
key stored in Supabase secrets, never in the frontend). This is planned for later and needs your
provider account; no credentials are stored in this repository.

## Exchange rates

Rates come from the free [Frankfurter API](https://frankfurter.dev) (no API key, called from
the browser). Nothing to configure. If it's unreachable, the expense form asks for the rate
manually. Rates are a blend of central-bank data: fine for splitting costs, not an official
accounting rate. Each expense stores its rate and the day it's for; editing an expense keeps
its saved rate unless the currency or date changes.

## Realtime (live updates)

Migration `20261211000007_realtime.sql` adds `trips`, `trip_members` and `expenses` to the
`supabase_realtime` publication. Realtime checks Row Level Security for every change, so people
only hear about trips they belong to. Profiles (names), invitations, splits and the audit log are
deliberately left out: the app re-reads what it needs through the normal, RLS-checked queries.
On a hosted project this migration is applied by `supabase db push` like the others; there's
nothing to switch on in the dashboard. Locally, the first subscription after `supabase start`
takes a few seconds to warm up, so a change made in that window may not appear live.

## Security model (summary)
- Every table has Row Level Security; clients only get the privileges listed in
  `supabase/migrations/20261211000003_security.sql`.
- Money data, memberships and invitations cannot be written directly by clients; this happens
  through validated server-side functions (`supabase/migrations/20261211000004_*` for trips
  and invitations, `20261211000005_*` for expenses).
- For expenses the client sends only what the person entered. The database recalculates the
  converted amount and every share with integer maths identical to `src/lib/money`; the
  shared cases in `src/lib/money/test-vectors.json` (conversion, allocation, balances) run
  against both (`05_money_parity`,
  generated by `node scripts/generate-money-parity-tests.mjs`).
- Balances come from `get_trip_balances` and `get_my_trip_summaries`
  (`20261211000006_balances.sql`). They run with the caller's own rights, so Row Level Security
  applies inside them: non-members simply get no rows. Suggested transfers are worked out in
  the app from those balances; they're display-only and never stored.
- Edits carry the version they were based on, so a stale save is refused instead of
  overwriting someone else's change. Deletes are soft; every create, edit and delete is
  written to the append-only audit log in the same transaction.
- Invitation links and codes are random secrets generated in the database. Only their SHA-256
  hash is stored, so they're shown once when created. Failed join attempts are limited to 10 per
  15 minutes per user, so codes can't be guessed.
- `npm run db:test` proves isolation between trips, owner-only settings, archived read-only
  trips, immutable audit logs and hidden email addresses.
