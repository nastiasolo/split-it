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

## Security model (summary)
- Every table has Row Level Security; clients only get the privileges listed in
  `supabase/migrations/20261211000003_security.sql`.
- Money data, memberships and invitations cannot be written directly by clients; this happens
  through validated server-side functions (added in Phases 5–6).
- `npm run db:test` proves isolation between trips, owner-only settings, archived read-only
  trips, immutable audit logs and hidden email addresses.
