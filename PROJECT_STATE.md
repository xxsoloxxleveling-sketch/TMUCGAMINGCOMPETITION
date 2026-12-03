# CET Gaming League · TMUC Abbottabad

## Implementation

React, Vite, TypeScript and Tailwind serve the single-page tournament site. Cloudflare Pages Functions handle public registration, protected organiser operations and scheduled maintenance. Supabase supplies PostgreSQL, Auth and private receipt storage. The event and four games start closed. Manual Easypaisa reconciliation is required.

## Design and artwork

Cream #F3EDE1, carbon #191919, orange #FF601C, stone #888477, gold #F8CA45 and white. Self-hosted Barlow and Barlow Condensed, illustrated arcade cabinet, original indexed sprites, four independently choreographed Canvas worlds. The hero title uses a darker orange for contrast. The motion control, viewport observer, tab visibility handling and reduced-motion posters limit movement. Event date is 9 December 2026. Other event details without organiser input display announcement placeholders.

## Responsibilities and completed work

- Public worker built navigation, split hero, four game selectors, event guide, rules, responsive form, optional team roster, upload progress, retry handling and reference receipt.
- Animation worker built the shared engine, sprites, hero and all four game timelines. A GPT-6 Luna worker took over final artwork refinements after the requested model cap.
- Backend worker built the migrations, transactional submission and review, closed-by-default availability and capacity gates, Turnstile verification, rate limits, request fingerprints, AES-GCM identification protection, image validation and private storage cleanup.
- Supervisor implemented the allowlisted dashboard, private receipt signing, manual decisions, notes, search, filtering, pagination, CSV export, settings, participant metrics, deployment preparation and integration review.

## Test results

- The production TypeScript and Vite build succeeded. The local Cloudflare runtime compiled the Functions and served both the public website and /admin. Unconfigured APIs returned errors and maintenance rejected an unauthorised request.
- Six Node test cases passed, including a multi-scenario test using real embedded PostgreSQL and mocked external transports. Coverage includes four successful registrations, validation, idempotent retry, duplicate transaction/email, closed or full games, masked ID, private bucket configuration, corrupt/oversize images, interrupted storage, payment approval and rejection, anonymous access rejection, retention cleanup and CSV protection.
- Six Chrome layout/login checks passed at 360, 390, 768, 1024 and 1440 px before the final refinements. Checks included horizontal overflow, game selection, keyboard skip navigation and reduced-motion stability. Those earlier screenshots remain local-only under ignored artifacts/ and predate the artwork and contrast refinements.
- Local mobile Lighthouse measured 94 performance and 96 accessibility before final refinements. FCP 0.8 s, LCP 3.1 s, total blocking time 30 ms, CLS 0.02. The reported heading contrast and visible-label discrepancies were addressed. No post-fix Lighthouse score was measured.
- The full Playwright suite includes public payment form, authenticated review/settings, and browser-to-Pages-function-to-PostgreSQL integration tests. Automatic approval review declined to execute the final Chrome run because workspace review credits were exhausted. These later browser scenarios and post-refinement captures remain unverified.

## Deployment, outstanding inputs and known limits

The local Git repository has no remote. The intended private GitHub target is `xxsoloxxleveling-sketch/cet-gaming-league`. There is no verified public deployment. GitHub connector can inspect repositories but has no repository creation action. Local browser automation is unavailable in this chat, so creating the remote repository could not be completed. Cloudflare Pages configuration, GitHub verification/retention workflows, secret names and staging rehearsal steps are in README.md and .env.example.

Need the intended GitHub owner/repository, Cloudflare and Supabase access, chosen domain and DNS control if using a custom domain, organiser admin accounts, and real Turnstile configuration. Need approved Easypaisa number/account title, fees, entry opening decisions, rules, identity mode, privacy notice and retention period. The event date is 9 December 2026. Venue, deadline, game formats, team sizes, capacities, official logo and public contact may remain unannounced where permitted by the organiser.

Live Auth, object storage, production-like runtime limits, Turnstile, domain/TLS and actual Easypaisa reconciliation require a connected staging rehearsal. Keep production entries closed until that rehearsal succeeds and the organiser approves opening them.

## Final artwork and preview

The final Tekken frame shows the enlarged fighters at kick impact (7.15 s). The FC frame shows a midfield pass (4.5 s). All five native-resolution fallback images were regenerated. The four timelines passed periodicity checks. Of 60 sampled frames per world, 53 Tekken, 60 FC, 54 Call of Duty and 59 PUBG frames were distinct. The hero had 60 distinct samples. Per-game 95th-percentile software rasterization times were 2.6–6.1 ms on this machine. These timings measure the local rasterizer, not browser frame rates.

The final build passed and the six backend/database test cases passed on rerun. Run npm run preview:layouts after building for the local desktop/mobile switcher on port 4174. The switcher serves the final build and is excluded from production deployment. The saved browser screenshots predate the artwork and contrast refinements. The final expanded 15-test browser suite still needs to run.
