# BYES launch checklist

Registration and external email are closed in development. Production requires a separate approval and project.

## Infrastructure and access

- [ ] Create the approved production Supabase project in the agreed region and a separate hosting environment. Review plan quotas, backups and recovery objectives. Apply the reviewed migrations in sequence to a staging restore first. Verify private buckets, RLS, API grants and service-only RPCs.
- [ ] Serve the public site over HTTPS. Keep production credentials out of preview builds. The current account client and upload-worker CORS allow only loopback. Before launch, explicitly review and test an allowlist for the approved production account origin. Do not point the public deployment to development.
- [ ] Use Google Cloud OAuth web credentials for the production project. Set the authorized redirect URI to the exact callback shown by Supabase under Google provider settings. In Supabase configure the approved site URL and allow only the exact application callback URL. Enable Google, keep password and email login disabled, and verify sign-in, logout, expired sessions and return destinations.
- [ ] Only the project URL and publishable key belong in frontend configuration. Keep OAuth secrets, service-role credentials, mail API credentials and database access in the hosting secret manager. Restrict access, rotate on exposure and exclude tokens and contact details from logs.
- [ ] Verify the first administrator’s Auth UUID and run the existing one-time bootstrap. Enroll TOTP, confirm AAL2 enforcement and arrange independent recovery. Assign eligibility and finance officers separately. Verify that each sees only the relevant evidence.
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
