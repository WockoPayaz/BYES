# BYES launch readiness · 7 December 2026

**NO-GO for public registration.** Production intake and external email are off. No production administrator was appointed. No hosting migration, purchase, merge or public launch took place.

[Verified release candidate 46ffab89c5473c554f9b712b43415393a3b2183e](https://github.com/WockoPayaz/BYES/commit/46ffab89c5473c554f9b712b43415393a3b2183e) on codex/pass-7-5-release-preparation, based on Pass 7 at 550e8b1. The subsequent handoff commit changes documentation only.

## Hosting decision

[Current deployment](https://byes-website-25.vercel.app/) still serves the earlier frontend. GET requests to /, /registration/, /login/, /portal/, /admin/ and /auth/callback/ returned 200. Account pages retained development wording, public revalidation caching and no Referrer-Policy header. The sampled portal bundle contained neither project reference. Authenticated deployment access and the plan were unavailable. The candidate has **not** been deployed or validated on the live host.

Confirm the plan before deployment. [Vercel terms](https://vercel.com/legal/terms) and [fair use guidance](https://vercel.com/docs/limits/fair-use-guidelines) restrict Hobby to personal, noncommercial use. Treat the team fee request as commercial even with manual transfers. If on Hobby, recommend [Cloudflare Pages Free](https://developers.cloudflare.com/pages/platform/limits/) subject to organizer approval and a terms review. Use a static build with npm ci, npm run build and dist, including the supplied _headers and _redirects. Keep account variables out of previews. Before any move obtain approval for one new exact origin, then change the app guard, browser test, worker CORS, Supabase URLs, Google origin and site variables together. Recheck every route, headers and callback before retiring the old deployment. No other origin is authorized today.

## Production checks

- Verified byes-2026-prod in Sydney, reference rhmekfoitvdvsceffano, healthy and initially empty. Applied all 15 migrations through 20261206182942 without seeds. Generated public types matched. No development data copied. Checked zero users, teams, stored objects, audit entries, bank versions, staff assignments, open editions, mail settings and queued work.
- Verified RLS on all application tables in public and byes_private, public-only API exposure and no client grants for direct team writes, audit edits or mail claims. Both private buckets enforce a 2 MiB limit. Production security advisor returned no findings. The earlier leaked-password warning concerns password credentials. Keep password authentication off.
- Deployed registration-proof v1 with JWT verification. The authorized origin passed preflight with HTTP 200. Preview and loopback preflights returned 403. Unauthenticated worker, registration, communications, finance_action and mail_job requests returned 401.
- Supabase Site URL is https://byes-website-25.vercel.app with only https://byes-website-25.vercel.app/auth/callback/ as an additional redirect. No wildcard. Declared configuration matched after applying it. Email and anonymous login are disabled. TOTP enrollment and verification are enabled. The public provider list was empty. Google requires organizer credentials before anyone can sign in.

## Automated verification

| Scope | Result and boundary |
| --- | --- |
| Static checks | Lint, TypeScript, Deno check, production build and whitespace checks passed. npm audit reported zero vulnerabilities. Staged credential scan found no matching keys. Compiled asset checks found no development endpoint, secret credential or test fixture markers. |
| Release browser | Chrome passed the compiled exact-origin, CSP, Google authorize URL and callback, missing-key, preview and unknown-host tests. OAuth navigation was intercepted. This does not verify Google consent or hosting header delivery. |
| Isolated journey | Disposable PostgreSQL, PostgREST, Deno worker and Chrome passed with synthetic identities and simulated Auth and Storage. Covered application, proof upload, eligibility, corrections, locked fees, receipt, manual finance verification, confirmation download, notices and announcements with mail disabled. |
| Access and races | Six API identities, cross-team denials, staff separation, role grant and revocation, MFA, audit integrity, invalid and interrupted uploads, duplicate references, concurrent capacity and payment reviews, repeated approval and revenue checks passed locally. |
| Frontend regression | Synthetic Google PKCE, expired sessions, mobile registration at five widths and public review at ten widths passed, including motion, navigation, accessibility and fee boundaries. No physical device or live human login was tested. |
| Mail | 14 mocked templates and retry checks passed. Confirmed the previous SQL conversion could overflow. The worker and migration now cap large delays at 86,400 seconds before integer conversion. A 999999999999-second delay passed regression testing. No external messages sent. |

Keep credentials, authorization headers, signed URLs, personal records and evidence out of logs and analytics. Review provider log access and retention before launch. A prior hosted development oversized upload returned 503 instead of local 413. Treat either as a failed upload, preserve prior evidence and retry a smaller image. Recheck on the selected host.

## Recovery and free-tier estimate

The isolated AES-256-GCM recovery drill staged two applications, six participants, three roles and synthetic bytes from both private buckets. It rejected a wrong key and produced a separate rotated-key snapshot reusing unchanged objects without downloading them again. The procedure covers application records, selected Auth records, sequences and private files. No production backup or live Auth cutover was performed. A custodian must approve nightly and pre-change snapshots, separate key custody, retention and recovery objectives, then rehearse reconciliation and rollback using the [operator checklist](LAUNCH_CHECKLIST.md).

The measured database was 12,424,883 bytes against 500 MB. [Supabase Free](https://supabase.com/pricing) includes 1 GB storage and 5 GB egress, with [500,000 monthly function invocations](https://supabase.com/docs/guides/functions/pricing). At 250 participants and at least three per team, plan for 250 proofs and up to 83 receipts. At 500 kB each that is about 167 MB, or 666 MiB at the file limit. Two full preview rounds plus an initial backup could transfer about 2.1 GB before API overhead. One upload and two previews per object suggest about 999 worker calls. These estimates exclude drafts, replacements, repeated reviews, retries, other projects sharing quotas and traffic before submission. Check organization usage daily, reuse encrypted snapshots, monitor cleanup and pause intake before exhausting quotas. Free projects may pause after inactivity.

## Organizer decisions in order

1. Confirm eligible hosting or authorize preparation of a specific replacement origin. Approve Sydney data handling, privacy notices, safeguards for minors, retention, cleanup, incident contacts and backup ownership.
2. Follow the [Google and deployment steps](LAUNCH_CHECKLIST.md#production-operator-steps). Use a Web client with External audience, openid, email and profile only. Google redirects to https://rhmekfoitvdvsceffano.supabase.co/auth/v1/callback. Enter credentials directly in production Supabase. Verify public availability, production-only build variables, headers, real Google return and logout while intake stays closed.
3. Verify the human administrator's Auth UUID and obtain explicit approval before bootstrap. Require TOTP, test AAL2, onboard separate reviewers and verify revocation. Approve bank details and reconciliation responsibility. The ledger supports one exceptional refund record per verified payment.
4. Confirm the settings before opening. Super Admin controls availability, staff and bank instructions. Database policy sets 250 seats, provisional reservation on submission, waitlist off, PKR 2,500 per participant through 15 December 2026 Karachi time and PKR 3,000 thereafter until closure at midnight starting 18 December. Fees lock at submission. There is no automatic payment deadline. Any date or policy change requires separate approval.
5. Complete the [physical-device checks](LAUNCH_CHECKLIST.md#physical-device-gate), controlled staging rehearsal and recovery sign-off. Use the portal as the authoritative notification channel. Keep email off until separate sender, domain, credential and delivery approval.
6. Record all results and request explicit launch authorization before opening registration. If the cutoff has passed, keep registration closed pending an approved schedule.
