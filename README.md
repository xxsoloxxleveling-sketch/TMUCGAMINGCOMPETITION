# CET Gaming League

A single-page tournament site for TMUC Abbottabad with an organiser dashboard at `/admin`. Each of the five arcade illustrations is drawn locally from original sprite and scene data. Public entries require a manual Easypaisa transfer, a receipt, and review by an authorised organiser.

## Run locally

Use a current Node 22 LTS release or later. Install with `npm ci`. Run `npm run dev` for frontend development. For the complete local Cloudflare Pages runtime, run `npm run build` followed by `npm run pages:dev`. For Vercel, the root `api/` functions adapt the same backend handlers. With no service configuration, the public page remains available and entry is closed.

For connected staging, copy `.env.example` to `.dev.vars`, supply staging credentials there, and run the Pages runtime. Vite alone serves the interface. It does not execute Pages Functions. Do not use real participant records during setup.

## Configure Supabase

1. Create a dedicated project and run all SQL files in `supabase/migrations` in filename order using the SQL editor, or link the Supabase CLI to the project and run `supabase db push`. The migration seeds four closed games, an event row, and a private bucket named `receipts`.
2. In Authentication settings disable new sign-ups and anonymous sign-ins. Create organiser users through the Supabase dashboard. Add each approved account to the allowlist with the following parameterised example, replacing the placeholder in the SQL editor. Remove its row to revoke access. [Supabase Auth configuration](https://supabase.com/docs/guides/auth/general-configuration)
3. Configure password recovery and account management through the organiser's Supabase administrator. Establish the approved retention period and review backup retention with the organiser. Store service credentials and encryption keys in the institution’s secret manager. Avoid logging request bodies, authorization headers, signed links and receipt data.

```sql
insert into public.admin_users (user_id)
values ('<organiser-auth-user-uuid>'::uuid);
```

## Deploy on Vercel and configure GitHub

1. Import `xxsoloxxleveling-sketch/TMUCGAMINGCOMPETITION` into Vercel. Use the repository root, `npm run build` as the build command, and `dist` as the output directory. The `api/` directory adapts the existing backend to Vercel Functions; a static-only upload cannot run registrations or the organiser dashboard. Vercel rewrites `/admin` and nested admin API routes in `vercel.json`. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Vercel Functions](https://vercel.com/docs/functions)
2. In the Vercel project’s Environment Variables settings, add the bindings below for Production. Use separate Supabase projects and Turnstile keys for Preview when staging is configured. Never prefix a server secret with `VITE_`. Redeploy after changing bindings. Place Vercel Functions in a region close to the selected Supabase region.
3. Create a Turnstile widget for the actual event hostname. Add the approved custom domain in Vercel, complete DNS validation, and check its HTTPS certificate. Turnstile verification checks the request hostname.
4. To run hourly retention and orphan-receipt cleanup, set the GitHub Actions repository variable `CET_SITE_URL` to the verified HTTPS origin and repository secret `MAINTENANCE_SECRET` to the same value as Vercel. Enable scheduled Actions on the default branch. Run the retention workflow manually and verify success before opening entries. Each request processes up to 50 expired registrations and 20 receipt files. Cleanup also runs after successful submissions.
5. Sign in to `/admin`. The event date is prefilled as 9 December 2026. Set approved fees, capacity (registration entries per game), format, optional team size, account holder, Easypaisa number, rules, privacy notice, identification mode and retention period. Venue and public contacts appear once supplied. Approve identification and privacy settings, then enable the intended games and event. Student ID is the initial mode. Full CNIC and partial CNIC modes allow participants to omit the CNIC number; any full CNIC photo and email are also optional. Student ID mode still requires a student ID. Full CNIC collection requires explicit institutional approval. Keep the event closed until a successful connected staging rehearsal.

| Binding | Value |
|---|---|
| SUPABASE_URL | HTTPS project URL |
| SUPABASE_PUBLISHABLE_KEY | Publishable key used for Auth password sign-in |
| SUPABASE_SECRET_KEY | Server-only secret key for PostgREST and private Storage |
| TURNSTILE_SITE_KEY | Widget site key |
| TURNSTILE_SECRET_KEY | Server-only widget secret |
| IDENTIFICATION_KEY | Base64 encoding of exactly 32 cryptographically random bytes for AES-GCM |
| RATE_LIMIT_SECRET | Independent random secret for keyed IP and idempotency fingerprints |
| MAINTENANCE_SECRET | Independent random bearer secret shared only with the cleanup scheduler |

Keep Supabase secret, Turnstile, encryption, rate-limit and maintenance secrets in Vercel and GitHub Actions secret settings only; never commit their values to this repository.

## Registration and review

The public endpoint validates availability, upload size and actual image contents. It encrypts identification when supplied, stores omitted email/CNIC fields as SQL NULL, generates a unique reference inside PostgreSQL, and atomically checks capacity and uniqueness. A pending payment occupies one entry. A rejected entry releases that capacity. Configured teams supply a named roster. The participant counter includes confirmed teammates.

In the dashboard, open an entry, request its 60-second private receipt link, and compare the transaction ID and amount against actual Easypaisa records. Approve or reject the payment and retain review notes as needed. Status changes are audited. Filtered CSV exports omit ID, email, transaction identifiers and receipt links. Refreshing the dashboard requires a new sign-in. Signed receipt links are bearer links and should stay within the review session.

## Verify

- `npm test` exercises the functions and migrations locally. The embedded PostgreSQL tests use synthetic data and substitute network transports.
- `npm run build` checks the frontend and function TypeScript projects and builds the production assets.
- `npm run test:browser` runs Chrome checks. Set `CET_BROWSER_CHANNEL=chromium` and run `npx playwright install chromium` to use managed Chromium. The tests start their own Vite server on port 4173.
- Before public launch, verify a registration and private receipt against the actual staging services, sign in as an allowlisted organiser, verify both review decisions and check that anonymous receipt reads fail. Check Turnstile, retention, production domain and HTTPS on the deployed hostname.
- See [project status](PROJECT_STATE.md) for measured results, screenshots and outstanding launch inputs.

## Desktop and mobile review

After building, run `npm run preview:layouts` and open `http://127.0.0.1:4174/layout-preview.html`. Choose Desktop or Mobile to inspect the same build at 1440 or 390 CSS pixels. This reviewer runs locally. Use `npm run art:verify` to regenerate the five static fallbacks and validate the animation timelines.

