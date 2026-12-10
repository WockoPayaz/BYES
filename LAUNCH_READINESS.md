# BYES launch readiness · 11 December 2026

## Final release review · 11 December 2026

Registration is open. Vercel reported the ready production deployment at `fc90244`. The reviewed 9D branch at `558fd320` contains that main commit. Hosted development has the event-day RPC and migration. Production has the named-counter migration and lacks the event-day RPC and its ledger entry. Pass 10 adds no migration. At release, check both the ledger and function before applying the single pending 9D migration, then deploy the reviewed frontend.

Production reported 200 places, 3–5 people per team, maximum age 25, PKR 2,500 through 13 December and PKR 3,000 thereafter through 18 December (Asia/Karachi). Event dates remain 22–23 December in the edition copy. There is no automatic payment deadline. At the read-only snapshot the counts were 51 named participants, 139 intended places, 9 reserved seats and 0 payment-confirmed participants. These figures will change during intake.

All three production storage buckets were private. At inspection they held 6,030,542 bytes in 25 proof objects, zero receipts and zero study PDFs. There were zero detached study PDFs. Monthly bandwidth consumption was not measured. Replacements can accumulate and authorized exports or repeated PDF downloads use bandwidth. The public counter already pauses when hidden. The 9D desk now pauses polling while hidden and refreshes on return.

Local checks use synthetic registrations and payments. Hosted development verification used a rolled-back synthetic officer for event-day overview access. Hardware cameras, live Google consent, actual hosted private transfers and mailbox delivery still require the organizer walkthrough. No verified production recovery point exists. See the [organizer checklist](LAUNCH_CHECKLIST.md#final-organizer-checklist--pass-10) and [staff guides](STAFF_GUIDES.md).



Pass 9A verified the synchronized main baseline `f362a3d` and exercised the recent workflows in isolated development. Production registration is open. See the Pass 9A entry in PROGRESS.md for the migration crosswalk, test coverage and outstanding physical-device checks.

## Pass 8A production status

Registration was already open before Pass 8A and remains open. The temporary hold was released in production migration 20261206214028. The verified deployment is dpl_GN9CHjncZUxw5ojM343egvXizm7y. Earlier closed-state reports below are historical. This deployment does not resolve outstanding organizer or safeguarding gates. See PROGRESS.md for verification.

## Historical prelaunch assessment

**NO-GO for public registration.** Production intake and external email are off. The organizer explicitly authorized the first production Super Admin. Verified one grant and one matching bootstrap audit entry. No hosting migration, purchase, merge or public launch took place.

[Production](https://www.balochistanyes.site/) runs commit de3517c94017bda7a622c52f334283ef24a7be84 from a clean Git archive on byes-website-2.5, [Vercel deployment](https://vercel.com/bmuncommiitteerooms/byes-website-2.5/3eFRyWkxZeajfGGhEoFsPHtXqzKF). The production branch remains main. Avoid replacing this deployment with an older main build. The organizer retains hosting eligibility responsibility.

DNS resolved to Vercel. HTTPS and path-preserving apex 308 passed. Chrome returned 200 on home, registration, login, portal, admin and callback. Verified canonical metadata, CSP, no-referrer and account no-store after correcting trailing slash matching. Loaded scripts contained the production reference and no development reference or secret key pattern. Intercepted Google navigation targeted the production project and exact www callback. The organizer completed a fresh production sign-in. Supabase confirmed a Google identity with verified email on 7 December. Worker v2 rejected apex, former hostname and preview preflights. Production contained no applications or files, so no fixture cleanup was needed.

## Production checks

- Verified byes-2026-prod in Sydney, reference rhmekfoitvdvsceffano, healthy and initially empty. Applied 17 migrations through 20261206182942 without seeds. Generated public types matched. No development data copied. Initial checks found zero users, teams, stored objects, audit entries, bank versions, staff assignments, open editions, mail settings and queued work.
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

The isolated AES-256-GCM recovery drill staged two applications, six participants, three roles and synthetic objects from all three private buckets, including a study PDF. It rejected a wrong key and produced a separate rotated-key snapshot reusing unchanged objects without downloading them again. The procedure covers application records, selected Auth records, sequences and private files. No production backup or live Auth cutover was performed. A custodian must approve nightly and pre-change snapshots, separate key custody, retention and recovery objectives, then rehearse reconciliation and rollback using the [operator checklist](LAUNCH_CHECKLIST.md).

The measured database was 12,424,883 bytes against 500 MB. [Supabase Free](https://supabase.com/pricing) includes 1 GB storage and 5 GB egress, with [500,000 monthly function invocations](https://supabase.com/docs/guides/functions/pricing). At 298 participants allow 99 receipts and 298 proofs, up to 794 MiB before replacements. Monitor storage and egress daily.



## Pass 7.6 · 7 December 2026

**NO-GO pending organizer checks.** Deployed de3517c94017bda7a622c52f334283ef24a7be84 to [production](https://www.balochistanyes.site/). The verified production hold byes_2026_prelaunch_hold remains mandatory until explicit launch approval. No external mail. The separate access action requires an AAL2 Super Admin, reason and confirmation. Routine edition saves reject registration_enabled. Only after written authorization may the operator release the hold and the signed-in administrator enable intake. Verify the audit, live endpoint, sign-in and application access immediately. Reapply the hold if activation fails while closed.

**Emergency closure** — In Admin → Edition settings → Public registration access, enter an incident reason, choose Close registration and confirm. Verify registration.closed, registration_info available=false and a fresh closed portal. Restore the production-only hold after closure. Preserve applications and bank evidence.

Production and mobile Chrome agree on 298 seats, age 25, 3–5 participants, PKR 2,500 through 13 December and PKR 3,000 from 14 December until 19 December 00:00 Karachi. Reservations on submission, waitlist off, one team transfer, exceptional refunds only and no automatic payment deadline. Public values load on page entry. Refresh after changes. Unavailable configuration shows an unavailable page. The 298 ceiling and fee boundaries were verified from configuration and lifecycle logic, not by filling production.

Development anonymous API and isolated SQL, six-identity PostgREST, Chrome, Deno upload, concurrency, locked pricing, eligibility, payment, notification and synthetic recovery regressions passed. Ten responsive widths, motion, deadline and accessibility review, lint, TypeScript, build and staged credential scan passed. Live home, guide, privacy, admin and simulated lookup failure checked. Google OAuth launch requirement complete. Organizer confirmed domain ownership, branding verification, External audience, In production status and successful sign-in by a user outside the test list. The live login button redirected to Google with only email and profile scopes. No explicit openid scope or additional Google API permissions were requested.

### Open gates
- Confirm bank ownership independently. Required fields present. Verified distinct Super Admin, Registration Officer and Finance Officer accounts with MFA. Confirm finance access to bank records.
- Confirm Vercel eligibility and actual receipt at contact@balochistanyes.site. Hostinger MX records alone cannot prove delivery.
- Approve guardian authorization before any under-18 upload, who verifies it, minimal consent records and escalation to a named safeguarding lead. The existing leader acknowledgment does not prove guardian consent. Implement the approved process before opening.
- Organizer is primary backup custodian. No production snapshot taken. Confirm encrypted destination and separate vault, provide operator credentials locally and verify isolated restoration following the checklist. Only synthetic restore passed.
- Record Android Chrome and iPhone Safari results. Test camera, gallery and retake on the [protected preview](https://byes-website-25-nxu3tqhfu-bmuncommiitteerooms.vercel.app). Test authenticated upload retry, receipt and download in isolated staging with synthetic files. Open from Instagram in external browser for Google sign-in.
