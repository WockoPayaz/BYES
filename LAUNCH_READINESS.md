# BYES launch readiness · 7 December 2026

**NO-GO for public registration.** Production intake and external email are off. The organizer explicitly authorized the first production Super Admin. Verified one grant and one matching bootstrap audit entry. No hosting migration, purchase, merge or public launch took place.

[Production](https://www.balochistanyes.site/) runs commit affed90f3f79919cd33a03678ef67ce283735754 from a clean Git archive on byes-website-2.5, [Vercel deployment](https://vercel.com/bmuncommiitteerooms/byes-website-2.5/EMuVDHuG5rF7Ve38ongoUsBho7J6). The production branch remains main. Avoid replacing this deployment with an older main build. The organizer retains hosting eligibility responsibility.

DNS resolved to Vercel. HTTPS and path-preserving apex 308 passed. Chrome returned 200 on home, registration, login, portal, admin and callback. Verified canonical metadata, CSP, no-referrer and account no-store after correcting trailing slash matching. Loaded scripts contained the production reference and no development reference or secret key pattern. Intercepted Google navigation targeted the production project and exact www callback. The organizer completed a fresh production sign-in. Supabase confirmed a Google identity with verified email on 7 December. Worker v2 rejected apex, former hostname and preview preflights. Production contained no applications or files, so no fixture cleanup was needed.

## Production checks

- Verified byes-2026-prod in Sydney, reference rhmekfoitvdvsceffano, healthy and initially empty. Applied 16 migrations through 20261206182942 without seeds. Generated public types matched. No development data copied. Initial checks found zero users, teams, stored objects, audit entries, bank versions, staff assignments, open editions, mail settings and queued work.
- Verified RLS on all application tables in public and byes_private, public-only API exposure and no client grants for direct team writes, audit edits or mail claims. Both private buckets enforce a 2 MiB limit. Production security advisor returned no findings. The earlier leaked-password warning concerns password credentials. Keep password authentication off.
- Deployed registration-proof v2 with JWT verification. The authorized origin passed preflight with HTTP 200. Preview and loopback preflights returned 403. Unauthenticated worker, registration, communications, finance_action and mail_job requests returned 401.
- Supabase Site URL is https://www.balochistanyes.site with only https://www.balochistanyes.site/auth/callback/ as an additional redirect. No wildcard. Declared configuration matched after applying it. Email and anonymous login are disabled. TOTP enrollment and verification are enabled. Google is the only enabled provider. One verified human identity was present at onboarding. The authenticated client cannot execute the administrator bootstrap, insert roles directly or update audit entries. The deployed role lookup requires the signed-in user ID and AAL2. Verified one TOTP factor and one AAL2 session for the authorized administrator. The organizer confirmed dashboard access. A registration officer grant is recorded. Verify finance coverage and bank settings before launch.

## Automated verification

| Scope | Result and boundary |
| --- | --- |
| Static checks | Lint, TypeScript, Deno check, production build and whitespace checks passed. npm audit reported zero vulnerabilities. Staged credential scan found no matching keys. Compiled asset checks found no development endpoint, secret credential or test fixture markers. |
| Release browser | Chrome passed the compiled exact-origin, CSP, Google authorize URL and callback, missing-key, preview and unknown-host tests. OAuth navigation was intercepted. This does not verify Google consent. |
| Isolated journey | Disposable PostgreSQL, PostgREST, Deno worker and Chrome passed with synthetic identities and simulated Auth and Storage. Covered application, proof upload, eligibility, corrections, locked fees, receipt, manual finance verification, confirmation download, notices and announcements with mail disabled. |
| Access and races | Six API identities, cross-team denials, staff separation, role grant and revocation, MFA, audit integrity, invalid and interrupted uploads, duplicate references, concurrent capacity and payment reviews, repeated approval and revenue checks passed locally. |
| Frontend regression | Synthetic Google PKCE, expired sessions, mobile registration at five widths and public review at ten widths passed, including motion, navigation, accessibility and fee boundaries. Physical-device results require organizer confirmation. |
| Mail | 14 mocked templates and retry checks passed. Confirmed the previous SQL conversion could overflow. The worker and migration now cap large delays at 86,400 seconds before integer conversion. A 999999999999-second delay passed regression testing. No external messages sent. |

Keep credentials, authorization headers, signed URLs, personal records and evidence out of logs and analytics. Review provider log access and retention before launch. A prior hosted development oversized upload returned 503 instead of local 413. Treat either as a failed upload, preserve prior evidence and retry a smaller image. Recheck on the selected host.

## Recovery and free-tier estimate

The isolated AES-256-GCM recovery drill staged two applications, six participants, three roles and synthetic bytes from both private buckets. It rejected a wrong key and produced a separate rotated-key snapshot reusing unchanged objects without downloading them again. The procedure covers application records, selected Auth records, sequences and private files. No production backup or live Auth cutover was performed. A custodian must approve nightly and pre-change snapshots, separate key custody, retention and recovery objectives, then rehearse reconciliation and rollback using the [operator checklist](LAUNCH_CHECKLIST.md).

The measured database was 12,424,883 bytes against 500 MB. [Supabase Free](https://supabase.com/pricing) includes 1 GB storage and 5 GB egress, with [500,000 monthly function invocations](https://supabase.com/docs/guides/functions/pricing). At 250 participants and at least three per team, plan for 250 proofs and up to 83 receipts. At 500 kB each that is about 167 MB, or 666 MiB at the file limit. Two full preview rounds plus an initial backup could transfer about 2.1 GB before API overhead. One upload and two previews per object suggest about 999 worker calls. These estimates exclude drafts, replacements, repeated reviews, retries, other projects sharing quotas and traffic before submission. Check organization usage daily, reuse encrypted snapshots, monitor cleanup and pause intake before exhausting quotas. Free projects may pause after inactivity.

## Organizer decisions in order

1. Confirm existing hosting eligibility. Approve Sydney data handling, privacy notices, safeguards for minors, retention, cleanup, incident contacts and backup ownership.
2. Confirm the Google audience is External and published for public users. Test logout, return paths and physical devices before opening.
3. Onboard separate reviewers and verify revocation. Approve bank details and reconciliation responsibility. The ledger supports one exceptional refund record per verified payment.
4. Confirm the settings before opening. Super Admin controls availability, staff and bank instructions. Database policy sets 250 seats, provisional reservation on submission, waitlist off, PKR 2,500 per participant through 15 December 2026 Karachi time and PKR 3,000 thereafter until closure at midnight starting 18 December. Fees lock at submission. There is no automatic payment deadline. Any date or policy change requires separate approval.
5. Complete the [physical-device checks](LAUNCH_CHECKLIST.md#physical-device-gate), controlled staging rehearsal and recovery sign-off. Use the portal as the authoritative notification channel. Keep email off until separate sender, domain, credential and delivery approval.
6. Record all results and request explicit launch authorization before opening registration. If the cutoff has passed, keep registration closed pending an approved schedule.
