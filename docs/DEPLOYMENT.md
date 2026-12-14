# Deploying Split It

Production runs on two services:

- **Supabase:** the database, login emails, Realtime and the API. All data protection lives here,
  in Row Level Security.
- **Vercel:** serves the built static app (HTML, JS, CSS, icons). It runs no server code and holds
  no secrets.

Follow the steps in order the first time. Allow about an hour, most of it for email (SMTP) setup.
In the steps below, `split-it.vercel.app` stands for your own Vercel address.

What you need: this GitHub repository, a [Supabase](https://supabase.com) account, a
[Vercel](https://vercel.com) account (sign up with GitHub), and an account with an email provider
(Brevo works without owning a domain; Resend or Postmark need a domain you can add DNS records to).

> **The one rule:** the browser only ever gets the **publishable (anon)** key. The **secret /
> service_role** key never goes into Vercel, a `VITE_` variable, the code or a chat. The build
> refuses to run if it finds a secret key in a `VITE_` variable.

---

## 1. Create the Supabase project

1. In the [Supabase dashboard](https://supabase.com/dashboard), click **New project**. Pick a region
   close to your users (e.g. *Frankfurt* or *Stockholm* for Denmark). Save the generated
   database password in a password manager.
2. From this folder, link the project and apply the schema:
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>   # the id in the dashboard URL
   npx supabase db push --remote
   ```
   `--remote` matters: since Supabase CLI 3, `db push` without it targets your *local* database
   and only says "Local database is up to date". `db push --remote` applies every file in `supabase/migrations/`, in order: tables, Row Level Security,
   functions, balances and Realtime.
   **It never uploads `supabase/seed.sql`**, so the demo users and trips stay on your machine.
3. Check it worked: **Table Editor** should list `trips`, `expenses` and the other tables, each
   marked *RLS enabled*. **Database → Publications → supabase_realtime** should list `trips`,
   `trip_members` and `expenses`.

## 2. Configure login (Authentication)

The app logs people in with a one-time code that's emailed to them; the same email also
contains a one-click login link.

1. **Authentication → URL Configuration**
   - *Site URL*: your production address, e.g. `https://split-it.vercel.app`. You'll know the exact
     address after step 4; come back and update it then. The login link in emails is built from
     this value.
   - *Redirect URLs*: add `https://split-it.vercel.app/**`.
2. **Authentication → Sign In / Providers → Email**: keep *Email* enabled. Set *Email OTP
   expiration* to `600` seconds and *Email OTP length* to `6`. The app expects exactly 6 digits.
3. **Custom SMTP (required).** Supabase's built-in sender is for trying things out: it sends only
   a few emails per hour, only to your own team's addresses, and its default template has no
   6-digit code. Supabase also only lets you edit templates (next step) once custom SMTP is set up.

   **Without a domain: Brevo (free, 300 emails/day)**
   - Sign up at [brevo.com](https://www.brevo.com) on the Free plan.
   - *Senders* (account menu → Senders, Domains & Dedicated IPs, or
     `app.brevo.com/senders/list`): add sender *Split It* with your own email address, and
     confirm it.
   - *SMTP & API → SMTP* (`app.brevo.com/settings/keys/smtp`): note the server
     `smtp-relay.brevo.com`, port `587` and your **Login** (`…@smtp-brevo.com`), then
     **Generate a new SMTP key**.
   - *Security → Authorised IPs* (`app.brevo.com/security/authorised_ips`): click
     **Deactivate for SMTP keys**. Otherwise Brevo blocks Supabase's mail servers as "unknown IP
     addresses": logins fail with a 500 error, and Brevo emails you about a new IP. Supabase
     sends from changing IPs, so approving a single IP only works until the next change. The SMTP
     key, stored only in Supabase, remains the protection.
   - Trade-off: emails claim to come from your personal address but are sent by Brevo, so some
     can land in spam. Fine for a group of friends; buy a domain if that becomes a problem.

   **With a domain:** at your provider (Resend, Postmark, Brevo…), verify the domain (it gives
   you DNS records to add) and create SMTP credentials. Use a sender like
   `Split It <login@yourdomain.com>`.

   Then enter the details in **Authentication → Emails → SMTP Settings** (enable custom SMTP;
   username is the provider's SMTP login, password is the SMTP key). The credentials stay in
   Supabase; nothing goes into this repository. Optionally raise the email limit in
   **Authentication → Rate Limits** to suit your group (e.g. 30 per hour).
4. **Authentication → Emails → Templates**: for both **Magic Link** (returning users) and
   **Confirm signup** (first login):
   - Subject: `Your Split It login code`
   - Body: paste the full contents of `supabase/templates/login.html`.

   Local templates (in `supabase/config.jsonc`) are *not* uploaded by `db push`, so this step is
   manual.

## 3. Copy the public connection details

**Project Settings → API Keys** (or **Data API**):

- *Project URL*, e.g. `https://abcdefgh.supabase.co`, becomes `VITE_SUPABASE_URL`
- *Publishable key* (`sb_publishable_…`), or the legacy *anon* key, becomes
  `VITE_SUPABASE_ANON_KEY`

The publishable key is designed to be public: it only identifies the project, and Row Level
Security decides what each logged-in person can see. Ignore the *secret* / *service_role* key;
the app never needs it.

## 4. Deploy on Vercel

1. In Vercel, click **Add New… → Project** and import the `split-it` GitHub repository.
2. Vercel detects **Vite**. Leave the build settings as they are: `vercel.json` already sets the
   build command (`npm run build`) and the output folder (`dist`).
3. Under **Environment Variables**, add these for *Production* and *Preview*:

   | Name | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Project URL from step 3 |
   | `VITE_SUPABASE_ANON_KEY` | Publishable key from step 3 |
   | `VITE_APP_URL` | Your production address, e.g. `https://split-it.vercel.app` |

   `VITE_APP_URL` is used for invitation links, so links shared from a preview deployment still
   point at the real app.
4. Click **Deploy**. If a variable is missing or wrong, the build stops with a clear
   *Build stopped:* message instead of publishing a broken app.
5. Once it's live, go back to Supabase (step 2.1) and make sure *Site URL* and *Redirect URLs*
   match the real address.

`vercel.json` also configures:
- **Deep links:** every path serves the app, so `/join/…` and `/trips/…` links work.
- **Caching:** hashed files are cached for a year; `index.html`, the service worker and the
  manifest are always revalidated, so new versions are picked up.
- **Security headers:** a strict Content-Security-Policy (only this site, `*.supabase.co` and the
  exchange-rate API may be contacted, no `eval`, no framing), `nosniff`, `no-referrer` (so
  invitation links never leak via the Referer header) and a restrictive Permissions-Policy.
  `npm run preview` sends the same headers locally.

## 5. Check the live app (about 10 minutes)

Use two real email addresses, or one on your laptop and one on your phone.

- [ ] Log in with person A: the email arrives from your own sender, the 6-digit code works, and
      the link in the email logs in too.
- [ ] Create a trip and add an expense in a foreign currency: the exchange rate fills in by itself.
- [ ] Create an invitation link and open it as person B: B can join.
- [ ] With both people on the trip page, B adds an expense: it appears for A within a second or
      two, without reloading.
- [ ] Balances and suggested transfers look right; *Copy summary* works.
- [ ] **Install on a phone.** Android/Chrome: menu → *Install app*. iPhone/Safari: Share → *Add to
      Home Screen*. It opens full screen with the Split It icon.
- [ ] Turn on airplane mode: the app still opens, already-loaded screens stay visible with the
      *You're offline* banner, and saving shows an offline error. Turn it off again: data refreshes.
- [ ] Headers: `curl -sI https://<your-app>/ | grep -i content-security-policy` prints the policy.

## Day-to-day

- **Frontend changes:** push to `main` and Vercel deploys automatically. Other branches and pull
  requests get preview URLs.
- **Database changes:** add a new migration in `supabase/migrations/`, test it locally
  (`npm run db:reset && npm run db:test`), then run `npx supabase db push --remote` **before** merging
  frontend code that depends on it. Never edit a migration that has already been pushed;
  write a new one.
- **New version prompt:** after each deploy, open apps show *A new version of Split It is
  available* with a **Reload** button.
- **Rollback:** Vercel → *Deployments* → pick an earlier one → *Instant Rollback*. Database
  migrations only go forward; undo a change with a new migration.

## Custom domain (optional)

Add the domain in Vercel → *Settings → Domains*, then update the three places that name the
address: Supabase *Site URL* and *Redirect URLs*, and the Vercel variable `VITE_APP_URL`. Then
redeploy. If you also give Supabase a custom domain, add it to `connect-src` (both `https://` and
`wss://`) in `vercel.json`'s Content-Security-Policy.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| Build fails with *Build stopped: … not set* | Add the missing variable in Vercel, then redeploy. |
| Build fails with *… SECRET key* | You pasted the secret key. Use the publishable key, and **rotate the secret key** in Supabase (Project Settings → API Keys) in case it leaked. |
| The login link in the email opens `localhost` | Supabase *Site URL* still points to localhost (step 2.1). |
| Login says *We couldn't send the email right now* (500 on `/auth/v1/otp`) | The email provider refused the email. With Brevo, check for an "unknown IP" email and deactivate IP blocking for SMTP keys (step 2.3). Otherwise check the SMTP username, key and verified sender. |
| Login emails don't arrive | Check spam first, then your provider's delivery logs (Brevo: *Transactional → Logs*). |
| "Invalid login code" | Code expired (10 minutes) or a newer one was requested; only the latest code works. |
| The app shows *The app is not configured correctly* | The variables were added after the last build. Redeploy. |
| Nothing loads; the console mentions *Content Security Policy* | You're using a Supabase custom domain. See *Custom domain* above. |
| The project stops responding after a quiet week | Free Supabase projects pause when inactive. Restore it from the dashboard, or upgrade the plan. |

## Security checklist

- Row Level Security is on for every table. `npm run db:test` proves trip isolation, owner-only
  settings, read-only archived trips, immutable audit logs and hidden email addresses. Before
  release, the same attacks were also run against the real REST API with real logins: reading
  other trips, writing tables directly, tampering with amounts, forged tokens. All were refused.
- Only the publishable key is in the browser. The build blocks secret keys.
- Turn on two-factor authentication for your Supabase, Vercel and GitHub accounts: anyone with
  access to them controls the data.
- Check which database backups your Supabase plan includes, and whether that's enough for you.
