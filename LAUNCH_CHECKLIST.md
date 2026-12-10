# BYES launch checklist

Production registration is open. Use synthetic teams in isolated development for the walkthrough. External email activation has its own checklist below.

## Final organizer checklist · Pass 10

**Technical checks completed.** Registration reads the production edition settings. The named counter excludes empty draft slots. Isolated checks cover the participant journey, independent reviews, academic publication, event-day attendance and encrypted recovery of all three private buckets. Staff can use the [five desk guides](STAFF_GUIDES.md). Production deployment of the 9D desk is pending.

**Organizer sign-off.** Record the owner, date and outcome for each open item.

- [ ] Confirm the BYES venue, exact campus/building and entrance separately from the Expo venue. Approve the final itinerary and session times in PKT.
- [ ] Supply approved study guides, rules and reference links for all three competitions. Approve committee names, roles and portraits, sponsor names and partner assets. Review the Expo copy and supplied portrait in the release preview.
- [ ] Assign check-in officers to verified Google identities, verify MFA and name an event-day escalation contact. Assign independent eligibility and finance reviewers and a bank reconciliation owner.
- [ ] Test actual Google sign-in and callback, camera permissions, private document and receipt transfers, a study PDF upload and download, and a generated admission pass scanned from paper and a phone. Use authorized staging fixtures on physical Android and iPhone devices.
- [ ] Verify the support mailbox can receive a message and an organizer can reply. Confirm who handles correction, access and finance escalations.
- [ ] Approve guardian consent, safeguarding contact and procedures for under-18 participants, identity-evidence retention and privacy incident handling.
- [ ] Name emergency administrator custodians and rehearse account and MFA recovery without changing live grants.
- [ ] Record acceptance of the deferred production recovery risk. There is no verified production recovery point. Backup provisioning, external email activation and destructive cleanup remain deferred.
- [ ] Recheck the migration ledger and deployment SHA before release. Apply only the pending 9D event-day migration in production before deploying a frontend that calls it. The named-counter migration is already installed.

## Infrastructure and access

- [x] Verified production reference rhmekfoitvdvsceffano, applied 15 migrations without seeds, checked RLS and the private buckets, and deployed registration-proof v2 with JWT verification.
- [ ] Approve Sydney data residency, production hosting eligibility, retention and recovery objectives before collection.
- [x] Production variables, deployment, account headers, worker preflight and OAuth request destination verified on www.
- [x] Organizer signed in on the canonical domain. Production confirmed Google-only authentication and verified email.
- [ ] Verify authenticated uploads in controlled staging and record physical-device results.
- [x] Google OAuth launch requirement complete. Organizer confirmed domain ownership, branding verification, External audience, In production status and successful sign-in by a user outside the test list. The live login button redirected to Google with only email and profile scopes. No explicit openid scope or additional Google API permissions were requested.
- [ ] Check logout, session expiry and return destinations on physical devices.
- [ ] Only the project URL and publishable key belong in frontend configuration. Keep OAuth secrets, service-role credentials, mail API credentials and database access in the hosting secret manager. Restrict access, rotate on exposure and exclude tokens and contact details from logs.
- [x] Verified Google identity, received explicit authorization and checked one production Super Admin assignment and matching audit entry. Confirmed the deployed role lookup requires AAL2.
- [x] Verified production TOTP and AAL2. Organizer confirmed dashboard access.
- [ ] Arrange independent recovery. Assign eligibility and finance officers separately. Verify both roles can read application evidence across stages, and that only the assigned role can make eligibility or finance decisions.
- [ ] Have a Super Admin configure organizer-approved bank details, IBAN and instructions. Arrange access to actual bank records and independent reconciliation. The current refund ledger permits one exceptional refund record per verified payment.

## Email activation

1. Approve a sender, domain, recipient policy, portal origin and transactional provider. The supplied adapter uses Resend’s HTTP API. Confirm current free-tier limits. In the provider dashboard add the sending domain, publish the displayed SPF and DKIM DNS records and verify the domain. Create a sending-only API key scoped to the approved domain.
2. On a trusted scheduled worker running Node 22 or newer with the repository dependencies installed, configure SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, BYES_MAIL_FROM and BYES_PORTAL_URL. The last value must be the approved HTTPS participant URL ending in /portal/. Keep the sender, portal URL and template stable throughout any retry window.
3. Test with mocks or a separately approved isolated recipient. After approval, on the intended database run `insert into byes_private.mail_settings(enabled) values(true) on conflict do nothing;`. Set BYES_MAIL_ENABLED=true on the worker and schedule `node scripts/transactional-mail.mjs` every minute with a single concurrent runner. Each invocation processes up to 20 jobs. Held historical messages stay held. [Provider idempotency documentation](https://resend.com/docs/dashboard/emails/idempotency-keys)
4. Monitor queue age, failed jobs, quota and provider bounce reports. “Accepted” means the provider accepted the request. Check mailbox delivery separately. Retry uses a stable notice ID, provider idempotency, bounded backoff and a lease. Resolve ambiguous or exhausted attempts against provider records before manual follow-up.
5. To pause, stop the scheduler, unset BYES_MAIL_ENABLED and delete the enablement row from byes_private.mail_settings. Existing leased requests may complete. In-portal notices continue. Pause and reconcile pending jobs before switching providers.

## Policy and verification

- [ ] Approve seat reservations, waitlist behavior, the correction window, exceptional refunds and any payment cutoff. No payment deadline is configured.
- [ ] Approve safeguarding, a privacy contact, incident response and separate retention periods for identity images, receipts, registration records, messages, email metadata, audit and backups. Assign an owner for private upload cleanup and monitor failures.
- [ ] Test physical Android and iOS devices, camera and file selection, receipt readability, notification controls, keyboard navigation and confirmation downloads. Hosted oversized uploads can return HTTP 503 while local validation returns 413. Verify retry and saved evidence.
- [ ] Exercise a synthetic team from Google sign-in through corrections, eligibility, bank instructions, manual payment verification, confirmation download and announcements. Verify role separation, read state, email retry and duplicate prevention. Clean only the test fixtures.
- [ ] Take a verified backup of database and private storage under the approved retention plan. Restore to an isolated project and reconcile object references, balances, role assignments and MFA recovery. Disable mail on restores to prevent replay.
- [ ] For rollback close intake, pause mail, preserve submitted records and revert the frontend deployment. Prefer a tested forward migration for database corrections. Reconcile bank credits, outbox leases and provider acceptance before resuming.
- [ ] Review Supabase advisors. Leaked-password protection screens password-based credentials. Google-only authentication delegates credential validation to Google. Keep password login disabled and revisit this warning before enabling any password flow.
- [ ] Obtain organizer sign-off before opening registration.

## Production operator steps

1. In Google Cloud Console choose a production project. Open Google Auth Platform → Branding, set the BYES application name, monitored support and developer contacts, and approved homepage, privacy and terms URLs. Review domain verification. Under Audience choose External. Complete verification if requested and publish to production for public accounts after approval. Use controlled test users until then.
2. In Data Access select only openid, userinfo.email and userinfo.profile. Under Clients create a Web application. The authorized JavaScript origin is https://www.balochistanyes.site and the Google redirect URI is https://rhmekfoitvdvsceffano.supabase.co/auth/v1/callback. [Google provider setup](https://supabase.com/docs/guides/auth/social-login/auth-google)
3. In production Supabase → Authentication → Providers → Google enter the client ID and secret, save and enable Google. Confirm all other providers, anonymous login and email remain off. URL Configuration must show Site URL https://www.balochistanyes.site and one additional redirect https://www.balochistanyes.site/auth/callback/. Never add wildcard previews. TOTP enrollment and verification must remain enabled.
4. The organizer must confirm hosting eligibility for the not-for-profit event. In production-only hosting settings set VITE_PROD_SUPABASE_URL=https://rhmekfoitvdvsceffano.supabase.co, VITE_PROD_SUPABASE_PUBLISHABLE_KEY to the production publishable key from Supabase API Keys, VITE_PROD_ACCOUNTS=true. Use npm ci, npm run build and dist. Never put service keys or Google secrets in Vite. For subsequent releases deploy the approved commit and verify no-store, no-referrer, frame denial and CSP on the account routes. Account access is separate from registration.
5. The first administrator bootstrap is complete. Do not repeat it. Open /admin/, enroll TOTP, verify six digits and test logout and recovery. Never share the setup key or QR. Require independent recovery coverage.
6. Each reviewer signs in with their own Google account. Verify identity and UUID, then grant exactly the appropriate role in Staff roles with a reason. Require TOTP before access. Check registration-only evidence isolation, finance-only receipt isolation, self-review denial and immediate revocation on controlled accounts. Remove temporary roles. Never create production fixture applications.
7. Obtain written approval of the bank destination and reconcile account ownership independently before entering bank details. Verify pricing and capacity using the release report. Rehearse in isolated staging. Record the go-live decision and responsible AAL2 administrator before using Edition settings. Leave external email disabled until separately authorized.

## Data protection and recovery sign-off

- [ ] Name a privacy contact, safeguarding lead for minors, access approver and backup custodian. Approve collection notices, consent requirements, complaint, correction, incident response and deletion procedures. Confirm Sydney hosting and cross-border handling. Restrict evidence to assigned staff. Never forward evidence by email or chat.
- [ ] Approve retention periods for drafts, eligibility evidence through appeals, financial evidence, notices, audit, Auth and backups. Schedule the existing cleanup worker hourly via `node scripts/collect-registration-proofs.mjs --production` with a server-side production service key. Monitor failures. This removes expired intents and detached proofs. Approved live-record purges require separate retention decisions and an audited operator procedure.
- [ ] Proposed cadence is nightly and immediately before changes, plus more frequent snapshots during collection. Pause writes and cleanup for a consistent recovery point. Use an access-restricted encrypted volume outside the repository. Store an independent encrypted copy separately. Generate a new random 32-byte base64 BYES_BACKUP_KEY per snapshot in a separate vault. Test retrieval regularly.
- [ ] From the reviewed checkout with development dependencies installed, set PGHOST, PGPORT, PGUSER, PGPASSWORD and PGDATABASE from the production direct or session pooler connection. Use verified TLS and the system trust store or NODE_EXTRA_CA_CERTS. Set SUPABASE_SERVICE_ROLE_KEY only in the trusted operator process. Run `node scripts/recovery.mjs backup ABSOLUTE_NEW_DIRECTORY`. After the first backup set BYES_PREVIOUS_ARCHIVE and BYES_PREVIOUS_KEY to the previous complete archive path and its vault key. This re-encrypts unchanged immutable objects locally, conserving bandwidth. Each new snapshot is self-contained. Require successful exit and manifest.byes. Dispose of partial archives securely. Keep the matching release commit and migration history.
- [ ] Recovery drill: prepare a disposable migrated local Supabase database on an encrypted volume. Set PGHOST=127.0.0.1 with its local port and credentials, remove the service key, supply the original vault key, and run `node scripts/recovery.mjs restore ABSOLUTE_ARCHIVE_DIRECTORY`. The fresh byes_recovery schema contains staged application records, selected Auth tables and sequence values. The sibling -recovered directory contains decrypted bucket-prefixed files. Restrict access, validate row counts, objects, audit continuity, confirmed amounts and reservations. Erase decrypted workspaces after review.
- [ ] For real recovery keep registration and email off. Have the database owner reconcile Auth IDs, invalidate sessions and reverify MFA. Rebuild the schema from the matching migrations. Review staged rows and import with the platform operator in dependency order, accounting for lifecycle triggers and sequence values. Upload objects through Storage to matching private buckets, verify references and reconcile bank records before approval. The drill tests staging recovery, not a live Auth or production cutover. For rollback restore the last compatible frontend and function releases, retain transaction history and use tested forward fixes.

## Organizer walkthrough

In Bank account, independently check the bank name, account holder, IBAN and optional account number with the organizer. Tell leaders to wait for eligibility approval, send the full locked team total once, then submit the receipt, reference, amount, date and method. Explain that finance checks bank records manually and the portal carries the decision. Keep account details out of this file.

In Staff roles, grant registration_officer for eligibility or finance_officer for reconciliation after verifying each Google UUID. Use separate accounts, record the reason and require TOTP. In Edition settings review open intake without saving. Confirm the configured capacity (200 at the Pass 10 review), submission reservations, waitlist off, the 13 December last early day and 18 December final registration day in Karachi. Do not add a payment deadline.

## Physical-device gate

On Android Chrome and iOS Safari, check signed-out return paths, Google sign-in, account selection, rotation and session expiry. In isolated staging use a synthetic team and test camera permission denial, retaking a photo, gallery upload, slow network retry, receipt readability, IBAN copy, correction notices and confirmation download. From Instagram open the link, choose Open in browser, and complete Google sign-in in external Chrome or Safari. Verify the callback returns to the intended portal. Record device, browser version and result without saving identity images.

- [ ] In Edition settings review production values and Karachi schedule without saving. The early cutoff is the first instant of regular pricing. Intake is open. Use the separate access action only for an explicit organizer decision. Capacity cannot drop below reserved seats. Age and team limits lock after first submission.

## Approved retention and custody

Organizer owns nightly and pre-change encrypted snapshots and 30-day rolling expiry. Keep keys independently in a vault. Verify manifests daily, rehearse isolated restore and designate independent emergency access to Google, Supabase, hosting and the vault. Test account recovery without sharing TOTP secrets. Do not repeat administrator bootstrap.

Privacy lead reviews abandoned drafts after 30 inactive days, registration records and receipts 12 months after the event, notices after 6 months and audit entries after 24 months. Eligibility lead records appeal completion and schedules proof purge 30 days later. Finance lead checks financial holds. Record legal, financial and safeguarding holds with restricted scope, owner, review date and release decision. Suspend deletion for held records. Require reviewed dry runs and two-person approval. Use Storage API and audited identity purge per SECURITY_MODEL.md, reconcile references, then purge eligible dependent records via reviewed maintenance transactions. Never bypass audit immutability. Expire backup copies and matching keys securely and reapply deletion manifests on restore. No destructive schedule enabled. Review [current gates and emergency closure](LAUNCH_READINESS.md).

## Pass 9B operator sign-off

- [ ] A Windows administrator verifies D: protection and recovery-key escrow, provisions D:\BYES-Backups with restricted ACLs and independent encrypted copy, and provisions BYES-BackupOperator without interactive administrator privileges.
- [ ] Register the independently stored BYES-Production-Recovery KeePass vault through a tested noninteractive adapter. Inject production DB and Storage credentials from the operator's Windows Credential Manager. Verify unattended retrieval after reboot and independent key recovery. Keep credentials out of task arguments and logs.
- [ ] Run scripts/daily-backup.ps1 with the approved directory and vault, decrypt and restore the first real archive into an isolated migrated database on encrypted storage, with mail disabled. Reconcile counts, object bytes, MFA factors, bank totals and audit history. Record snapshot time and verified archive identifier. Recovery provisioning is deferred. Keep this item open and record the accepted recovery risk in any release decision.
- [ ] Schedule BYES-Daily-Backup nightly with one concurrent instance. Route failed exits to the on-call custodian and alert independently if no successful archive appears within 26 hours. Test a failure notification and offline recovery before sign-off. Review 30-day expiry candidates and holds. Destructive expiry requires explicit authorization.
- [ ] Safeguarding proposal for approval: before the first evidence upload, evaluate the participant's age at submission. For an under-18 participant obtain guardian authorization through a restricted organizer channel, record participant ID, policy version, verification time and verifier. Restrict consent access and agree on withdrawal, retention and escalation with the safeguarding lead. Review already-collected minor evidence under restricted access. Organizer approval, implementation and physical-device testing remain pending.
- [ ] Assign independent named custodians for Google, Supabase, hosting and recovery keys. On administrator lockout use independently held provider recovery methods, verify the replacement administrator and MFA, revoke compromised sessions and rotate affected secrets, then document the incident. Rehearse without changing live grants. Finance owns bank-to-ledger reconciliation, refunds and holds. The privacy lead owns evidence access reviews, incident notification and deletion requests.

## Event-day desk

Open **Check-in** in the admin dashboard with an explicitly assigned Check-in Officer account and verified MFA. Scan the pass or enter its registration ID. Use the attendance overview to find a team by team or participant name. Opening a team verifies its current registration and payment.

Record check-in for each participant who arrives. Record card collection separately after check-in. If a connection drops or another officer records the action first, use **Retry lookup** to read the current record before handing out a card. Attendance and collection each retain their officer and timestamp.

Overview totals cover eligible participants across the event and refresh every 15 seconds. Team filters distinguish zero arrivals, some arrivals and a complete roster. Attendance and card distribution CSVs cover the full eligible roster regardless of the active filter. Exports record an audit entry. The screen shows PKT and CSV timestamps use UTC.

The recovery archive includes the private age-proof, payment-receipt and study-PDF buckets. Production backup provisioning remains deferred.
