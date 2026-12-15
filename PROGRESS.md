# Pass 2 · Public website

Monument Tie is the selected public direction. The Pass 1 source and browser script are archived under `archive/pass-1/`. Previous screenshots remain in `output/playwright/`. This workspace has no Git repository.

## Implementation checkpoints

- Inspected the existing foundation, content and both supplied SVG references. The cream opening poster, straight diagonals and navy follow-on composition guide the public page. Event dates visible in design reference artwork are unconfirmed and are excluded from the event configuration.

- **Navigation and hero.** The public masthead links to all requested destinations. Monument Tie keeps the existing transparent tie upright. Native scrolling drives letter separation, a copper graph stroke and a short desktop hold. The four earlier posters are preserved in the archive.

- **Registration.** Centralized the two calendar cutoffs and confirmed policies. Added the date-aware registration strip, Karachi countdown and dedicated guide with six process steps and a team-size calculator. Applications and payments remain disabled.

- **Public sections.** Added the participant-facing About spread, typed timetable and study hub, registration FAQs, sponsor announcements, combined committee section and closing invitation. Unconfirmed lists are empty and render publication notices.

## Validation and review · December 2, 2026

- Inspected rendered homepage heroes at 360, 390, 768, 1024, 1440 and 1920 px and reviewed full-page desktop and phone captures of the homepage and registration guide. Reduced the prominence of phone diagonals, constrained the tie on portrait tablets and shortened the edition label on narrow screens.
- Verified the short desktop hold, letter movement, forward and reverse scroll, static reduced-motion layout, keyboard menu dismissal, registration links, FAQ disclosure and both totals for teams of three, four and five.
- Corrected the countdown and pricing definition-list semantics following the accessibility audit. The final browser run passed the configured WCAG A/AA checks at 390 and 1440 px, both Karachi cutoff boundaries and document overflow checks at all six widths. The review reported no failing HTTP responses, browser console errors or runtime exceptions.
- TypeScript, ESLint and the production build passed. Checked both compiled page entries in Chrome, including registration URL normalization, a direct study section link, image decoding and social sharing artwork.
- Captures are available from the [README](README.md). Mobile checks used Chrome viewport emulation. Physical devices, other browser engines and production hosting were not tested.

## Next handoff

Pass 2 is complete for organizer review. Confirm the public hosting origin, precise cutoff times if they differ from inclusive Karachi calendar days, and approved programme, resources, sponsors and committee profiles when available. The next development pass requires approval of the public website. Backend and payment work remain deferred.

## Pass 2.5 · Art direction and motion · December 2, 2026

- Captured the existing site before editing. In the original sequence, the registration strip separated the opening tie from the navy About illustration. About now follows the hero directly. Registration remains accessible from the hero and the masthead, and the fee ledger follows About.
- Refined the Monument poster and built a reversible desktop handoff using the supplied tie. The larger acronym opens around the tie, the copper trace draws, and the same tie comes to rest beside the About headline. The phone layout and reduced-motion composition use local artwork positions. Layout measurement runs on changes to geometry and preferences.
- Restyled the fee ledger and countdown, paired the timetable with a branded study folio, refined keyboard-operated FAQ disclosures, compacted the sponsors and committee spread, and turned the final invitation into a red campaign poster. Confirmed event policies, calculator behavior and the Karachi deadline rules are preserved.
- Browser review led to a two-line phone edition label, a quieter phone chart, smoother arrival in About and a cream diagonal behind the closing tie to separate the folds from the red poster.

### Verification

- Type checking, ESLint and the Vite production build passed. The build reported about 121 kB of gzipped JavaScript and 8 kB of gzipped CSS. The public site reuses the original tie image and the existing Motion dependency.
- Chrome passed the review at widths of 360, 390, 768, 1024, 1440 and 1920 px. Verified forward and reverse scroll, alignment with the About position, return to the origin, viewport-height changes, resize across the mobile breakpoint during the transition and live reduced-motion changes.
- Verified navigation, keyboard disclosure controls, calculator totals at all three team sizes and both Karachi deadlines. Automated accessibility checks passed on the homepage and registration guide at desktop and phone widths. The browser review reported no overflow, failing HTTP responses, console errors or runtime exceptions.
- Mobile testing used Chrome viewport emulation. Physical Android performance and other browser engines remain unverified.

### Visual evidence

| Desktop comparison | Phone comparison | Normal-motion sequence |
| --- | --- | --- |
| [Before and after](output/playwright/pass-2.5/comparison-desktop.png) | [Before and after](output/playwright/pass-2.5/comparison-mobile.png) | [Four scroll positions](output/playwright/pass-2.5/scroll-sequence.png) |

Full-page captures are available for [desktop before](output/playwright/pass-2.5/before/homepage-1440.png), [desktop after](output/playwright/pass-2.5/after/homepage-1440.png), [phone before](output/playwright/pass-2.5/before/homepage-390.png) and [phone after](output/playwright/pass-2.5/after/homepage-390.png). The full-page after screenshots use reduced motion to show both complete compositions. Hero and sequence frames use normal motion.

### Current handoff

Pass 2.5 is ready for organizer review. The public registration guide remains informational. The programme, downloads, sponsors and committee await approved material. The hosting origin and any changes to the end-of-day Karachi cutoffs remain open. Pass 3 awaits approval.

## Pass 2.5.1 · Signature scroll repair

Reproduced the live failure on the previous deployment. At 390 px the moving tie was absent under both OS preferences. At 1440 px it appeared only with normal OS motion. Replaced the media gates with an explicit saved site preference and a short native sticky scene. The navy About panel rises beneath one continuous red tie. Reloading during the scene restores its scroll position. Registration content and policies retain their previous implementation.

The compiled site passed the six-width Chrome matrix under both OS preferences, including reverse travel, rapid scroll jumps, midpoint reload, resize, navigation, accessibility and fee checks. Five real browser frames per width are in output/playwright/pass-2.5.1. Physical phones and Instagram's embedded browsers require device verification.

## Pass 2.5.2 · Unified poster stage

Checkpoint branch checkpoint/pass-2.5.1 preserves a7e3a5c. Headed Chrome at 1280 px reproduced a −7.52 px tie offset with a 15 px classic scrollbar. The same viewport with overlay scrollbars reproduced no offset. The image has visible alpha bounds x=2–448 of 452 and an alpha-weighted centroid at 221.2. Corrected the layout axis, retained the original image and verified zero headed offset. Explicit shrinkable grid tracks guard the lettering against intrinsic overflow.

Removed the duplicate travelling image, scroll compensation curve, measurements of transformed boxes, negative margin overlap, animated SVG stroke, moving shadow and MotionValue graph. The CSS view timeline and one sticky stage now share a coordinate system. The native-scroll fallback seeks the same keyframes. The site's explicit static option remains available.

On this Chrome host the baseline continuous-wheel trace recorded 307 paints and 119 layouts. The replacement recorded 8 paints and 4 layouts. Median and p99 RAF intervals were about 6.1 and 6.2 ms in both runs. There were four intervals over 25 ms before and one after, zero reported long tasks and zero DevTools DroppedFrame events. The headed local run also reported one interval over 25 ms. These observations describe this machine and workload. Physical Android, Safari and Instagram WebViews require device testing.

Use scripts/review.mjs for geometry, zoom, touch, navigation, static-mode and registration regressions. Use scripts/profile-scroll.mjs for continuous wheel, reversal, pause and frame timing, optionally with BYES_HEADED=1. Use scripts/record-scroll.mjs for the Chrome screencast. Each accepts BYES_URL. Captures and timing distributions are under output/playwright/pass-2.5.2.

## Pass 3 · Database checkpoint

Created the local development branch and versioned schema, sealed storage buckets, MFA-aware role policies and internal lifecycle operations. Ran migrations, generated public database types and passed synthetic PostgreSQL authorization and simultaneous reservation tests. The local test cluster supplies small Auth/Storage contract fixtures. Hosted authorization, real OAuth and Storage API verification remain pending.

### Account and operations checkpoint

Added isolated static account entries, Google PKCE, email opt-in, callback scrubbing, fixed return destinations, verified sessions, local logout, protected shells and TOTP verification. Browser tests passed with synthetic Auth responses. Added the identity-checked CLI operator workflow, optional waitlist promotion, privacy draft and retention procedure. The public frontend can run without credentials; account access is gated to loopback.

### Verification and remaining hosted actions

Replayed six migrations on ephemeral PostgreSQL 17. Direct PostgREST 16.6 HTTP tests ran with separate anonymous, leader A, leader B, registration, finance and super-admin identities. Tested real row filtering and denied writes, concurrent reservations, price and age boundaries, stage-specific staff visibility, waitlist promotion and release, receipt versus identity authorization, MFA assurance and two-phase evidence purge. Storage tests used real PostgreSQL policies on synthetic Storage contract tables. Generated types cover the public schema.

The real JS client passed Playwright PKCE, redirect allowlist, session persistence, expiry, staff gate and sign-out tests against synthetic Auth responses. Public regression tests passed at all ten widths. Type checking, linting and the production build passed. Temporary generator dependencies were removed after generation. npm reported zero known vulnerabilities in the final dependency audit.

Hosted verification is outstanding. This chat exposes no Supabase project MCP tools and the CLI reports no access token. No hosted migration, Storage service test, actual Google sign-in, SMTP delivery or first administrator grant has been performed. The public deployment has no development database connection. Start from SUPABASE_SETUP.md after account authorization. The next registration pass awaits organizer review.

### Hosted development project verified

Verified the exact project name byes-2026-dev and reference vtzhmwkhysgnrkhfbsug through the authorized CLI. The application schema and remote migration history were empty before setup. Applied the six foundation migrations, then a seventh least-privilege migration after reviewing three advisor warnings. The three public read RPCs now run as the caller with column-level grants and row policies in the unexposed schema. All seven remote versions match the repository. The final hosted security advisor reported no warnings or errors.

Configured the development Site URL and exact OAuth return path for 127.0.0.1:5174, restricted the Data API to public, and regenerated database types from that project. The ignored local environment uses the project URL and publishable key. Hosted checks confirmed both private buckets, RLS on every application table, closed registration and zero team applications. Synthetic Auth sign-in, refresh, logout, own-profile isolation and negative staff checks passed. Anonymous and ordinary authenticated clients could neither retrieve signed links, read the synthetic objects, see them in a list, nor upload into either bucket. Removed the temporary identities and synthetic objects through their service APIs.

Google OAuth provider credentials are still required from the organizer. SMTP and the first super-admin assignment are pending separate setup. Production hosting remains independent of this development project.

A real hosted browser session also verified the participant portal after reload, denied the admin route to a non-staff identity, and redirected signed-out visitors. Testing exposed competing logout navigations. The Auth state listener now owns that redirect, and both the hosted browser check and isolated auth regression suite passed. The temporary browser account was deleted.

### Initial administrator

Organizer confirmed Google sign-in. Verified the requested Google identity had a confirmed email and a successful hosted sign-in, assigned the first development super administrator through the serialized bootstrap, and verified the assignment and audit event. Authenticator enrollment is pending. The requested second administrator uses a non-Google mailbox and has no hosted Auth identity yet. Enable and verify the custom SMTP sign-in flow before assigning that account. Keep administrator addresses and account IDs out of repository records.

### Google-only access

The organizer withdrew the second administrator request. Removed the local email sign-in form and disabled the hosted Email provider. Verified that Google is the sole enabled provider and that the existing Google administrator retains the role. The Google auth browser regression, lint and production build passed.

## Pass 4 · Registration backend

Added owner-scoped, revision-checked draft and submit operations around the existing admission transaction. Document operations keep both private buckets sealed and require a verified worker call. Added a rollback-only synthetic integration fixture. Local PostgreSQL 17 passed the new draft, evidence, closure and duplicate-submit checks and the existing role, lifecycle and concurrent reservation checks. Hosted application and browser checks are pending.

### Participant portal and browser checkpoint

The loopback Google account portal now includes the four-step application, verified leader email, stable member slots, private image upload and preview, authority confirmation, submission receipt and lifecycle history. Draft edits use a serial debounced writer and a server revision. The same leader can resume on a fresh session. Unsaved edits and selected images exist only in memory. The public registration guide links to the portal on configured loopback hosts.

Ran the four-step flow in Chrome through local PostgREST, PostgreSQL and the Deno worker with disposable Auth and Storage contracts. The fee and three reserved seats matched the submitted receipt. Inspected registration at 360, 390, 768, 1024 and 1440 px and captured the four steps at 390 and 1440 px. The public motion, navigation, calculator, accessibility and Karachi cutoff regression passed at all ten existing widths. Google PKCE, session expiry, staff denial and logout passed with the existing browser identity fixture.

### Hosted verification and handoff · December 3, 2026

Applied three incremental migrations to byes-2026-dev (vtzhmwkhysgnrkhfbsug) and deployed registration-proof. The hosted rollback-only SQL suite passed closed/open admission, team sizes, calendar age and Karachi price boundaries, draft resizing and recovery, account and revision binding, required proofs, authority confirmation, idempotent submission, fixed-size corrections, locked fees and cancellation. A separate hosted cleanup check passed for expired object claims. Local concurrency testing verified the collector skips a finalization that still holds its queue row.

Ran direct Auth, Data API, Edge and Storage requests using two temporary synthetic identities. A separate fixture edition supplied editable records while edition 2026 stayed closed. Real PNG upload, JPEG normalization and replacement, no-store preview, remove, malformed and truncated content rejection, cross-team denial, expired credentials and protected-write denial passed. Anonymous and authenticated clients could not download, sign or directly upload private objects. A 2 MiB + 1 byte request received HTTP 503 at the hosted gateway before worker execution. Its prior document and revision survived. The local worker returned HTTP 413 for that size. Two concurrent hosted admission transactions using validated proofs competed for three remaining seats. Exactly one team received three seats and the other received a capacity rejection.

Final hosted inventory showed ten migration versions, both private buckets, one super administrator, Google as the only enabled Auth provider, zero applications, zero age-proof objects, zero pending cleanup entries and zero synthetic accounts or fixture editions. Registration was disabled. The hosted security advisor reported its leaked-password protection warning; password sign-in is disabled. The public production hosting configuration was not changed.

ESLint, frontend TypeScript, Deno worker type checking and the production build passed. The local end-to-end browser run used real PostgREST, PostgreSQL and worker code with synthetic Auth and Storage contracts. Separate hosted tests exercised real Auth and Storage services. Browser regressions covered all requested widths, draft reload and return after logout, a dropped response after a committed save, failed-save retry, photo retry, eligibility and payment visibility, and the existing auth and public-site suites. See [registration screenshots](output/playwright/pass-4). Screenshots use synthetic records. Camera capture and OAuth inside Instagram were not exercised on physical devices. No new human Google sign-in was required for the synthetic tests.

Before opening collection, the organizer must approve safeguarding, privacy contact and retention arrangements, confirm provisional seat reservations and the correction window, assign private-file cleanup and review responsibilities, and complete the pending administrator authenticator enrollment. Verify camera capture and external-browser sign-in on target devices. Receipt submission and staff review interfaces are outside Pass 4.

## Pass 5 · Admin dashboard and eligibility verification

Verified the clean Pass 4 checkout against the GitHub branch tip at b78911a. Created codex/pass-5-admin-eligibility at that commit. The management interface will use the existing stage-scoped roles, independent review, edition seat ledger and loopback account gate.

### Implementation checkpoint

Added stage-scoped case search, aggregate seat counts, CSV projection, participant decisions by review round and revision-bound lifecycle actions. Role changes use the existing assignments and MFA lookup. The participant snapshot includes owner-scoped persistent notices. The worker streams approved review requests, and the browser offers temporary zoom and rotation. Initial TypeScript and ESLint checks passed. Verified the development name and project reference. Its dry run listed only the Pass 5 migration.

### Local and browser verification

The disposable PostgreSQL suite passed the role and edition-setting guards, participant correction restrictions, resubmission, stale versions, complete-team approval, release and waitlist promotion. It checked a second page of results with 21 synthetic applications. Chrome exercised search, queue selection, CSV download, preview zoom and rotation, mobile approval and a leader notification against real PostgREST and the Deno worker. Two simultaneous review requests using one version produced exactly one successful write. The public motion, navigation, fee calculator, Karachi cutoff and accessibility regression passed at all ten existing viewport sizes.

The hosted preflight found the closed 2026 edition, zero applications and one Super Admin in byes-2026-dev. Applied the review migration and deployed only registration-proof with JWT verification enabled. The hosted rollback-only registration and review suites passed. A follow-up migration orders multiple transitions within one transaction by insertion time.

### Hosted development verification and handoff · December 3, 2026

The final database has 12 migrations. The registration-proof worker is version 3 with JWT verification enabled. The final hosted review transaction passed, including chronological correction history, fixed membership, locked prices, promotion, approval and payment instructions. Two synthetic teams competing for the last three seats produced one reservation.

The hosted direct API suite used temporary Auth accounts and real TOTP enrollment and verification. It passed AAL1 denial, AAL2 role grant and revocation, self-edit denial, dashboard counts and scoped export, finance isolation, no-store private JPEG preview, two-administrator concurrency, complete-team approval and persistent leader notification. The oversized upload again received HTTP 503 at the hosted gateway versus HTTP 413 from the local worker. The existing object and revision survived. The client now distinguishes a size rejection from a service interruption and suggests retrying with a smaller image when appropriate.

After cleanup, the closed development edition had zero applications, member reviews, notifications, proof objects, queued objects, fixture editions or synthetic Auth accounts. One staff assignment and one verified factor remained for the existing Super Admin. Immutable audit entries retain opaque synthetic IDs, actions and test reasons. The waitlist is disabled and bank instructions are unconfigured. The security advisor's sole finding was the prior leaked-password protection warning on this Google-only project.

TypeScript, ESLint, Deno worker checking and the production build passed. Chrome verified authenticator setup, the four-step registration regression at five widths, participant-specific correction and resubmission, private preview controls, mobile review, the CSV download and updated portal. A compiled public-hostname smoke test for login, portal, administration and the registration guide made zero external requests. Physical mobile devices, a fresh human Google sign-in and a production deployment were outside this verification.

| Dashboard | Review | Leader portal |
| --- | --- | --- |
| [Desktop](output/playwright/pass-5/dashboard-desktop.png) · [Phone](output/playwright/pass-5/dashboard-phone.png) | [Desktop](output/playwright/pass-5/review-desktop.png) · [Phone](output/playwright/pass-5/review-phone.png) | [Correction](output/playwright/pass-5/portal-correction.png) · [Approval](output/playwright/pass-5/portal-approved.png) |

Before opening registration, the organizer should assign the intended reviewers, supply approved combined-payment instructions and settle safeguarding, privacy contact, retention, cleanup ownership and the correction window. Confirm reservation and waitlist policy before changing either operational setting. The current review round requires verification of the resubmitted roster. Identity correction and possible substitution require an officer's judgment against the evidence. Receipt submission remains outside Pass 5.

## Pass 6 · Payments and finance

Verified the clean Pass 5 branch and tracking reference at e5e4416. Created codex/pass-6-payments-finance. The existing private receipt bucket, locked application price, staff assurance checks and application row lock provide the payment workflow foundation.

### Payment implementation and database checks

Implemented versioned bank instructions, private receipt upload and preview, locked-fee submissions and independent finance review. Confirmation records the officer-entered bank credit in the transaction that changes registration state. The finance workspace reports verified and outstanding amounts and exports the filtered selection. Exceptional refunds are manual Super Admin records.

The rollback SQL suite passed against fresh PostgreSQL, including corrections, mismatched amounts, duplicate references, terminal rejection, idempotence, refunds and reserved seats. Browser testing found two issues: an empty bank record appeared configured and the receipt input overflowed the phone viewport. Corrected both and started the full regression again. The hosted preflight matched the project name and reference, one Super Admin, zero applications and closed registration; only the Pass 6 migration was pending.


### Final verification · December 4, 2026

Applied migration 20261203204204 to byes-2026-dev and deployed registration-proof version 4 with JWT verification enabled. Regenerated the public types against that project. The hosted registration, admin and finance rollback suites passed, including historical bank instructions, fee locking, correction and resubmission, duplicate references, a 21-team paginated export, rejection, independent confirmation, reservations, notifications and exceptional refund authorization. The hosted Auth and Storage suite used real TOTP sessions on synthetic users. It verified cross-team receipt denial, malformed image rejection, streamed finance preview, registration-officer isolation and two concurrent officers attempting confirmation. Exactly one officer succeeded, and the winning officer could retry idempotently.

After cleanup the hosted development edition was closed. Counts were zero for applications, payment attempts, bank versions, fixture editions, synthetic users, queued proof and receipt objects, and stored private objects. The existing staff assignment and verified MFA factor remained. Immutable audit entries retain the synthetic actions.

ESLint, TypeScript, Deno checking and the production build passed. The full local PostgreSQL, PostgREST, Deno and Chrome suite passed, including interrupted receipt retry, private preview and manual confirmation through the UI. Google PKCE and MFA fixture regressions passed. Public navigation, motion, pricing, time boundaries and accessibility passed at ten viewport sizes. Four compiled routes tested on a synthetic public hostname made zero external requests.

| Participant | Finance | Review |
| --- | --- | --- |
| [Phone transfer form](output/playwright/pass-6/participant-phone.png) | [Desktop workspace](output/playwright/pass-6/finance-desktop.png) | [Phone review](output/playwright/pass-6/review-phone.png) |

The hosted gateway returned HTTP 503 for the oversized-image regression; local size enforcement returned 413, and hosted saved evidence survived. The security advisor reported only the existing leaked-password-protection warning on the Google-only development project. Mobile testing used Chrome viewport emulation. Live bank transfers, physical devices and a fresh human Google sign-in were outside verification. Verified revenue is gross; recorded refunds appear separately. The implementation supports one exceptional refund record per verified payment.

Before collection, the organizer must supply the bank details and combined-payment instructions, assign MFA-enabled finance reviewers with bank-record access, approve financial retention and exceptional refund procedures, and arrange ongoing cleanup. Public registration remains closed.

## Pass 7 · Participant portal and communications

Verified the clean Pass 6 baseline at 4f66c10 and the hosted byes-2026-dev project identity. Existing eligibility and finance notifications remain the source of truth. Additional transitions, read state, audience publication and a held-by-default email outbox extend the same transaction architecture.

### Communications checkpoint

Implemented owner-scoped notification controls and confirmation downloads, role-checked announcement publication and a held-by-default mail queue. The first full local run passed the registration, eligibility and finance journeys, publication, read persistence and confirmation download. The development preflight confirmed zero applications, closed registration and a single pending migration. Applied that migration to byes-2026-dev. All external transport tests use a mock.

### Pass 7 verification and handoff · December 6, 2026

Applied 20261203232057 to byes-2026-dev. The local and hosted rollback suites passed all five announcement audiences across six states, AAL2 authorization, duplicate publication, notification read state, held jobs, retry leases, stale acknowledgement denial, confirmation access and finance notification counts. The hosted synthetic Auth and Storage regression passed TOTP, private uploads and previews, concurrent reviews and idempotent confirmation. Cleanup verification found zero applications, fixture accounts, stored private objects, notices, mail jobs and mail enablement rows. One staff assignment and one verified MFA factor remained. Registration is closed.

Chrome exercised the four-step application at five widths, eligibility correction, payment retry, announcement publishing, read state and the confirmed leader download. The public regression passed all ten viewport sizes, reduced motion, Karachi boundaries and accessibility checks. Google PKCE and session expiry used loopback fixtures. ESLint, TypeScript, the Deno worker check and the production build passed. Mock transport tests covered 14 templates, provider acceptance, throttling, retries, permanent failure and idempotency keys.

[Participant phone](output/playwright/pass-7/confirmed-phone.png) · [Admin communications](output/playwright/pass-7/announcements.png) · [Launch and sender setup](LAUNCH_CHECKLIST.md)

Confirmation downloads use UTF-8 text. Only Super Admins with MFA can publish. All applicants includes submitted teams, excluding unsubmitted drafts. External delivery is disabled. The Resend adapter requires organizer approval, verified sender credentials, a trusted scheduled worker and explicit database enablement. Provider acceptance does not establish inbox delivery. Physical-device checks and a fresh human Google sign-in remain organizer tasks. The hosted oversized-image test returned HTTP 503. The current ledger supports one exceptional refund record per verified payment. The sole security advisor warning concerns leaked-password protection on the Google-only project.

## Pass 7.5 · Production readiness

Verified local and remote Pass 7 at 550e8b1. The distinct production project rhmekfoitvdvsceffano in Sydney had zero users, buckets and application tables. The existing mail worker could pass a delay beyond the SQL integer range. Added a bounded adapter and incremental database fix with oversized delay tests.

### Production provisioning

Applied 15 migrations without seeds, compared generated types successfully and deployed registration-proof version 1 with JWT verification. Production schema checks showed private buckets, RLS, closed registration, no bank versions, staff or mail settings. Auth allows the exact approved Vercel origin and callback. Email login is disabled. Google is pending credentials. The production worker accepted the intended preflight, denied preview and loopback origins, and rejected unauthenticated access. The synthetic end-to-end journey passed on disposable PostgreSQL, PostgREST, Deno and Chrome.

### Release verification · 7 December 2026

Candidate 46ffab89c5473c554f9b712b43415393a3b2183e passed lint, type checking, Deno, build, dependency audit, mail, database, synthetic journey, responsive public review and compiled Chrome origin checks. Staged credential patterns were clear. The isolated encrypted restore recovered synthetic records and both bucket payloads, rejected a wrong key and verified rotated snapshot reuse.

[Launch readiness and remaining decisions](LAUNCH_READINESS.md) · [Operator checklist](LAUNCH_CHECKLIST.md)

Public registration remains NO-GO. The live Vercel site still serves the earlier build. Hosting eligibility, Google credentials, a verified human administrator, operational approvals and physical-device checks remain outstanding. No merge, email activation, registration opening or hosting migration occurred.

### Custom domain deployment · 7 December 2026

Verified Vercel project byes-website-2.5, DNS, HTTPS and path-preserving apex redirect. Applied exact www Auth URLs and deployed JWT-protected worker v2. Production-only Vite variables configured. Chrome origin restrictions, build, lint, TypeScript, Deno, synthetic database and mobile registration checks passed. Registration and external mail remain closed.

[Production](https://www.balochistanyes.site/) runs commit ad242a1bda166ac149f878444a7bf27066662576 from a clean Git archive on byes-website-2.5, [Vercel deployment](https://vercel.com/bmuncommiitteerooms/byes-website-2.5/EALU43TPNo3DtiMjBLf6BqNmLjUy). The production branch remains main. Avoid replacing this deployment with an older main build. The organizer retains hosting eligibility responsibility.

DNS resolved to Vercel. HTTPS and path-preserving apex 308 passed. Chrome returned 200 on home, registration, login, portal, admin and callback. Verified canonical metadata, CSP, no-referrer and account no-store after correcting trailing slash matching. Loaded scripts contained the production reference and no development reference or secret key pattern. Intercepted Google navigation targeted the production project and exact www callback. No human OAuth session yet. Worker v2 rejected apex, former hostname and preview preflights. Production contained no applications or files, so no fixture cleanup was needed.

Full isolated PostgREST and Deno journey passed through confirmation and notification. Google provider setup, verified human sign-in, explicit bootstrap approval and TOTP remain pending. NO-GO for registration.

### Edition controls · 7 December 2026

Deployed affed90 after TypeScript, lint, build, disposable database and rollback-only hosted development checks. Production registration was enabled despite a hardcoded Development label. Audit records show opening at 01:43:48 and operator closure at 01:46:00 Karachi time. Zero applications at closure. Only the intake flag changed. Staff assignments untouched. Verified MFA session and administrator dashboard access.

## Pass 7.6 · 7 December 2026

**NO-GO pending organizer checks.** Deployed de3517c94017bda7a622c52f334283ef24a7be84 to [production](https://www.balochistanyes.site/). The verified production hold byes_2026_prelaunch_hold remains mandatory until explicit launch approval. No external mail. The separate access action requires an AAL2 Super Admin, reason and confirmation. Routine edition saves reject registration_enabled. Only after written authorization may the operator release the hold and the signed-in administrator enable intake. Verify the audit, live endpoint, sign-in and application access immediately. Reapply the hold if activation fails while closed.

**Emergency closure** — In Admin → Edition settings → Public registration access, enter an incident reason, choose Close registration and confirm. Verify registration.closed, registration_info available=false and a fresh closed portal. Restore the production-only hold after closure. Preserve applications and bank evidence.

Production and mobile Chrome agree on 298 seats, age 25, 3–5 participants, PKR 2,500 through 13 December and PKR 3,000 from 14 December until 19 December 00:00 Karachi. Reservations on submission, waitlist off, one team transfer, exceptional refunds only and no automatic payment deadline. Public values load on page entry. Refresh after changes. Unavailable configuration shows an unavailable page. The 298 ceiling and fee boundaries were verified from configuration and lifecycle logic, not by filling production.

Development anonymous API and isolated SQL, six-identity PostgREST, Chrome, Deno upload, concurrency, locked pricing, eligibility, payment, notification and synthetic recovery regressions passed. Ten responsive widths, motion, deadline and accessibility review, lint, TypeScript, build and staged credential scan passed. Live home, guide, privacy, admin and simulated lookup failure checked. Prior human Google and MFA success does not prove public Google audience.

### Open gates
- Confirm bank ownership independently. Required fields present. Registration Officer and Super Admin MFA verified. A distinct Finance Officer must sign in, receive finance_officer by verified UUID, enroll TOTP and demonstrate bank-record access. Verify departmental isolation with controlled staging evidence.
- Confirm Google External / In production with an unlisted user, Vercel eligibility and actual receipt at contact@balochistanyes.site. Hostinger MX records alone cannot prove delivery.
- Approve guardian authorization before any under-18 upload, who verifies it, minimal consent records and escalation to a named safeguarding lead. The existing leader acknowledgment does not prove guardian consent. Implement the approved process before opening.
- Organizer is primary backup custodian. No production snapshot taken. Confirm encrypted destination and separate vault, provide operator credentials locally and verify isolated restoration following the checklist. Only synthetic restore passed.
- Record Android Chrome and iPhone Safari results. Test camera, gallery and retake on the [protected preview](https://byes-website-25-nxu3tqhfu-bmuncommiitteerooms.vercel.app). Test authenticated upload retry, receipt and download in isolated staging with synthetic files. Open from Instagram in external browser for Google sign-in.

## Pass 8A · 7 December 2026

Promoted staged deployment dpl_GN9CHjncZUxw5ojM343egvXizm7y to www.balochistanyes.site from the release-preparation working tree based on 11e80be. Previous deployment dpl_3eFRyWkxZeajfGGhEoFsPHtXqzKF. Production intake was already open and remains open. This supersedes the historical hold status above. Verified production migration 20261206214028 and absence of the temporary constraint. The local history marker intentionally performs no schema or intake changes. Never replay the production-only operation.

Summit dates are 22–23 December 2026. Registration follows the animated hero. Added three competition descriptions, shared application steps, portal links, Google guidance and PKT labels. No changes to submission-based age, locked pricing, reservations, auth destinations, upload behavior or payment processing.

Build, lint, disposable Postgres, synthetic Google PKCE and wizard tests passed. Chrome passed ten responsive sizes, axe, motion, touch, navigation, calculator and cutoff checks. Protected release assets were tested at the canonical browser origin with intercepted synthetic open, closed and failed configuration responses. The CLI-created automation credential was revoked. Live Chrome at 390 and 1440 px verified open registration, fees through 13 and 18 December and the portal login destination. No live account session or submission was used. Physical device checks and remaining organizer gates in LAUNCH_READINESS.md remain outstanding.

## Pass 8B · 7 December 2026

Promoted verified Vercel deployment dpl_HQbREVgyCxV6vLr9NsJDNiAuigvU to www.balochistanyes.site. Previous deployment dpl_GN9CHjncZUxw5ojM343egvXizm7y. Built from the existing Pass 8A working tree with a website-only staging directory. No database, worker, storage, auth, event or mail configuration changes.

Identity photos now validate, compress and upload on selection. Writes share one revision queue. The portal highlights next actions, current corrections and unread updates. Eligibility and finance queues now have explicit application controls, decision feedback and clearer status. Reviewed privacy copy retains the full notice link.

TypeScript, lint, build and isolated Chrome flows passed. Tested five wizard widths from 360 to 1440 px, including overlapping selections, failed replacement, retry, camera input, draft recovery and submission. Axe WCAG A/AA checks passed on participant and payment corrections at 390 and 1440 px. Disposable PostgreSQL, six-identity PostgREST, Deno proof worker and browser tests passed with synthetic Auth and Storage. Covered independent review, correction and resubmission, conflicting decisions, payment retry and verification, announcements and confirmation.

Protected staged assets passed synthetic Chrome registration and portal tests at the canonical origin. The temporary CLI automation credential was revoked before promotion. The production alias was verified after promotion. Public Chrome at 390 and 1440 px confirmed open intake and the portal Google sign-in destination. Live registration_info matched 298 places, 3–5 members, age 25, PKR 2,500 through 13 December and PKR 3,000 thereafter through 18 December inclusive in Pakistan. Event remains 22–23 December. No live sign-in, submission or payment test. Native camera and gallery behavior on physical iOS and Android devices remains unverified. Earlier launch-readiness follow-ups still apply.

## Pass 8C · 7 December 2026

Handoff commit 4d13596 preserved the previously deployed Pass 8A/8B changes and partial admission implementation. Homepage registration now follows How to Apply; the animated tie docks into About BYES. Confirmed leaders receive a branded A4 PDF with roster, verified fee, dates and opaque QR token. Explicit MFA-enabled Check-in Officers can verify a pass and record individual attendance and ID card collection; successful decisions are audited and duplicates rejected.

Development migration applied through Supabase MCP as 20261207122726; production applied as 20261207123604. Both correspond to repository migration 20261207063000_admission_check_in.sql. Reconcile migration version history before any future CLI db push; do not replay this DDL. Production verification showed intake open, five existing applications unchanged, zero passes/arrivals, anonymous RPC and direct table read denied.

Rollback-only development synthetic checks passed for ownership, unpaid denial, stable token, QR lookup, explicit role and AAL2, duplicate prevention, collection ordering, audit and private table restrictions. Chromium smoke test using actual PDF renderer and fictional five-member roster generated a valid one-page A4 PDF (508152 bytes) and decoded its QR token. The initial handoff and audit-patch Vercel previews built successfully. Physical phone camera/QR scanning, human authenticated production download and visual review remain outstanding. No real records used as fixtures. Existing organizer safeguards remain outstanding.

## Test registration cleanup · 8 December 2026

Super Admin with AAL2 may purge a test application after typing its exact registration ID (or UUID for drafts), providing a reason and attesting no genuine payment requires reconciliation. The version-checked transaction deletes the application and dependent roster, decisions, payment/refund records, pass, attendance and notices, releases reservations and retains immutable audit history and user accounts. File keys are queued transactionally; admin-registration-delete removes the bytes through the Storage API and verifies metadata absence, with a retry control for failures. Active/recent uploads block deletion. No production applications were deleted by this release. Development rollback-only synthetic confirmed purge passed role/MFA, confirmation, version, payment and admission removal, queue and unrelated-record isolation assertions. Production migration 20261208000513 corresponds to repository 20261207231000_admin_test_registration_purge.sql; development used 20261208000253 and 20261208000326. Reconcile hosted migration history before any CLI push. Application/review queues default newest submission first; finance defaults newest receipt first. Physical/authenticated UI and actual Storage removal remain to be tested by the organizer.

## Team communication claims · 9 December 2026

Applications, eligibility review and finance queues/details display a single communication owner. Authorized Super Admin, Registration Officer and Finance Officer accounts with MFA may claim visible non-closed applications; only the owner or Super Admin may release, and Super Admin may assign/reassign eligible staff. Claims persist through workflow transitions and My claimed teams shows the owner's teams and available submitted leader phone numbers. The separate private claim table cascades on application deletion, is not directly client-readable, and is updated under an application row lock with a version check and audit entry. Revoked staff assignments cease to be active. No eligibility, finance, payment, public availability or announcement delivery changes. This coordinates human outreach, not external messaging or automatic notice routing.

Development rollback-only tests passed for claiming, nonstaff/AAL1 denial, case visibility, duplicate/stale claim denial, reassign/release and cross-stage ownership. No new development security advisor findings. Vercel preview passed TypeScript/build. Production migration 20261209152500 and development migration 20261209152219 correspond to repository migration 20261209152000_team_contact_claims.sql; reconcile history before CLI push. Production confirmed 41 existing applications, zero initial claims, intake open, no anonymous execution/direct authenticated table read. Authenticated browser interaction remains unverified.

## Draft resume and multiple participant corrections · 9 December 2026

Persist the last wizard step in the owned registration details; existing drafts infer their first incomplete section. Individual correction decisions stay in eligibility review until staff explicitly send all corrections. Already returned applications can receive additional named correction requests, and leaders see current-round reasons separately. Corrected participants can edit their identity details; other identities remain protected. Existing review-round resubmission behavior and financial/seat rules are unchanged.

Development rollback tests passed for actual registration start/save/step/read of a synthetic draft, approval plus two individual correction decisions, dispatch and both named notices, adding a correction to a previously returned application, and the corrected-identity guard. A broader combined test was blocked by the tool; separate scoped synthetic tests passed. Vercel preview TypeScript/build passed. No real browser Google sign-in or physical-device upload/resume was performed. Production migration 20261209174831 and development 20261209174533 correspond to repository 20261209174500_draft_resume_multi_corrections.sql; reconcile hosted migration history before CLI push. Production preserved 42 applications including 38 drafts and one correction-stage application; intake remained open.

## Officer draft visibility · 9 December 2026

Registration and Finance Officers can now list, open and claim draft applications from Applications; draft details remain limited to team metadata and no identity evidence or approval/payment access is added. Finance overview includes drafts. Synthetic rollback-only tests for both roles passed, including nonstaff denial, draft decision denial and review queue exclusion. Production migration 20261209175906 and development 20261209175841 correspond to repository 20261209200000_officer_draft_visibility.sql; reconcile before CLI migration push. Production remained open with 41 applications (37 drafts). Authenticated browser test not performed.

## Full officer application visibility

Registration and finance officers with MFA can read all application stages, saved participant fields, leader email/phone, and preview valid uploaded identity evidence through the existing audited document endpoint. Claims can show saved draft leader phone. Review actions remain registration-officer-only, payment decisions remain finance-officer-only, and destructive/admin-only actions are unchanged. Development synthetic tests passed for both roles, draft and confirmed rosters, leader search, document authorization, claim phone, nonstaff/AAL1 isolation and denial of premature approval. No new security advisor warnings. Production migration 20261209193406 and development 20261209193259 correspond to repository 20261209203100_officer_full_application_read.sql; reconcile hosted migration history before CLI push. Production count after migration: 43 applications, 39 drafts, intake open. Actual private file downloads and authenticated browser interaction not tested.

## Early draft ineligibility

Registration Officers and Super Admins with MFA can reject an unfinished draft on a named participant's saved document evidence. Reason and confirmation required, independent review and stale-version guard retained; no draft approval, payment access, or deletion. Existing notification trigger sends named rejection reason; portal also displays it directly. Synthetic rollback test passed for early rejection, no seats, locked draft, notice, evidence requirement, wrong role, AAL1 and stale version denial. Production migration 20261209201103 and development 20261209200951 correspond to repository 20261210000100_draft_ineligible_review.sql; reconcile before CLI push. Production had 43 applications, 39 drafts, intake open. No actual application rejected by this change. Authenticated browser testing remains outstanding.

## Pass 9A · 10 December 2026

Local main was fast-forwarded to `f362a3d679ae89f5f76e204cc52c9d1821621c60`. Work continued in a separate checkout so the original handoff branch, 14 modified screenshots and untracked file stayed available.

| Since the original handoff | Changes |
| --- | --- |
| `fabdf7d`, `2f9ac4a`, PR #2 | Attendance and ID-card audit, completed 8C verification and hosted versions |
| PRs #3–6, `7f65406`, PR #8 | Relocated registration CTA, published sponsor artwork and replaced BBoIT logo, added paid-seat availability, opening animation and Vercel Web Analytics |
| PRs #9–11 | Super Admin test-registration cleanup, newest-first queues and public progress extended to unpaid registrations, drafts and planned team sizes |
| PRs #12–15 | Staff contact claims, saved wizard steps, batched participant corrections, draft visibility and full cross-stage officer reads |
| PRs #16–17 | Mobile admin navigation, lists, filters and dialogs, and evidence-based rejection of an unfinished draft |

### Supabase migration reconciliation

Repository 28 migrations, development 29 history entries, production 28. Sixteen repository versions match both ledgers exactly. The table gives the other repository entries. Development also records the intermediate purge fix `20261208000326_admin_test_purge_fix_variable` and the earlier public count `20261208115005_public_registered_seat_count`. The repository carries their final implementations. The production hold release is a historical marker in source.

| Migration | Repository | Development | Production |
| --- | --- | --- | --- |
| bound_mail_retry | 20261206182942 | 20261210140157 | 20261206182942 |
| release_2026_prelaunch_hold | 20261206214028 | Production only | 20261206214028 |
| admission_check_in | 20261207063000 | 20261207122726 | 20261207123604 |
| public_confirmed_seat_count | 20261207133437 | 20261207133415 | 20261207133437 |
| admin_test_registration_purge | 20261207231000 | 20261208000253 | 20261208000513 |
| registration_progress_including_drafts | 20261208115144 | 20261208115051 | 20261208115144 |
| public_planned_team_places | 20261208115518 | 20261208115504 | 20261208115518 |
| team_contact_claims | 20261209152000 | 20261209152219 | 20261209152500 |
| draft_resume_multi_corrections | 20261209174500 | 20261209174533 | 20261209174831 |
| officer_draft_visibility | 20261209200000 | 20261209175841 | 20261209175906 |
| officer_full_application_read | 20261209203100 | 20261209193259 | 20261209193406 |
| draft_ineligible_review | 20261210000100 | 20261209200951 | 20261209201103 |

The development mail function still used the older retry calculation. Applied only the reviewed repository `bound_mail_retry` migration to development after comparing its body with production. Verified the resulting function body hash matches production. The two hosted catalogs returned the same digest over 306 entries covering public and byes_private columns (names, types, nullability and defaults), indexes, policies and function definitions. The existing timestamps remain authoritative for each project. Before a future hosted schema release, match the proposed migration by name and definition against this crosswalk and apply only verified pending SQL. A timestamp-only push would identify previously installed changes as pending.

### Reliability checks

Regenerated the public database types from development. Finance now identifies an already verified bank reference and gives specific recovery instructions for stale reviews, bank instructions, invalid transfer fields and credit mismatches. The database continues enforcing the unique verified reference.

- Disposable PostgreSQL passed all migrations, persistent step recovery, multi-participant correction dispatch and resubmission, finance duplicate handling, team claiming, officer reads and decision restrictions, draft rejection, concurrency and encrypted restore checks.
- Loopback browser fixtures passed registration at 360, 390, 768, 1024 and 1440 px, including legacy draft recovery, interrupted saves, photo retries and submission. At 390 px the officer dashboard rendered a draft, expanded filters, navigated to claimed teams and stayed within the viewport. The finance RPC adapter surfaced the verified-reference message for a simulated database conflict.
- Production-build compilation and lint passed. Auth, storage and bank data in the browser checks were synthetic. Physical Android/iOS, live Google sign-in and real private-file transfers remain organizer walkthrough items. The optional combined PostgREST/Deno browser suite was not run in this checkout.
- Production access in this pass was limited to migration and schema metadata. No deployment or event-setting change was made.

## Pass 9B recovery and security status · 10 December 2026

Pass 9A is on GitHub at d347645 in draft PR #18. Review found no schema migration in its diff. The live migration ledgers still end at the verified 9A versions (development 29 entries, production 28). This diff requires no database deployment. The organizer deferred recovery provisioning and accepted the outstanding recovery risk so development can continue.

The recovery command exports application tables, users, identities and MFA factors, private sequences and objects in both evidence buckets. This is an application-data archive requiring matching schema migrations. It omits sessions, OAuth provider configuration and platform secrets. Capture configuration references separately under restricted custody. The repeatable-read snapshot now records its time. Object downloads use immutable identifiers. Missing objects fail the run; retry a fresh snapshot if cleanup races a download. The offline verify command authenticates the manifest and decrypts every table and object. Synthetic verification, wrong-key rejection and isolated staging restore passed. No genuine records were exported.

The daily runner creates an independent random key, checks vault retrieval, creates and verifies the archive, exits nonzero on failure and lists 30-day expiry candidates. Activate only after commissioning the protected volume, independent vault adapter, runner credentials, secondary copy, failure notification and missed-run monitor. Suppress expiry for holds and require two-person approval before deleting either archive or key. The new script expects a PowerShell SecretManagement adapter for the independent vault and credentials injected by the trusted runner. No destructive retention or orphan scan was scheduled. The existing cleanup worker claims queued detached proofs and receipts, removes via Storage API and acknowledges successful removal. Investigate unmatched objects using restricted metadata reconciliation before authorizing disposal.

Production security advisories include 17 RLS-without-policy informational findings, executable security-definer warnings for anonymous and authenticated roles, and leaked-password protection. Review exact function grants on each change. Google-only login remains the intended configuration. Existing isolated checks cover cross-team reads, MFA, finance decisions, duplicate verified references and audit immutability. Purge function source requires Super Admin with MFA and explicit confirmation. Preserve both officer roles' cross-stage evidence visibility. npm audit returned zero known advisories. A current-tree filename and selected private-key/token pattern check reported no matches; historical commits and external secret stores were outside that scan.

Local provisioning check found no proposed backup directory, named vault file on the searched paths, named runner account/task or BYES Credential Manager entries. BitLocker status inspection was denied. Production DB and Storage credentials were unavailable to the backup process. There is no verified production recovery point. Production backup provisioning, BitLocker, the independent vault and scheduling are deferred until further notice. A production incident could leave recent applicant records and private evidence without a verified restore path.

## Pass 9C · Study resources database

Development now has a study resource catalog for guides, rules and reference links. The public can read published rows. Academics Managers and Super Admins with MFA can create, edit, publish and unpublish entries. The catalog defaults to drafts, requires HTTPS links and grants no browser deletion privilege. No real resource content was added.

Repository migration 20261210230000 maps to hosted development migration 20261210142154. Production has neither version. The disposable database suite passed and a hosted rollback transaction verified AAL1 write denial, AAL2 creation and editing, and anonymous access to the published fixture only. The public study section and staff editing interface are still pending. Organizer-approved links are needed for publication.

### Pass 9C completion

Merged main at ec977d5 into the existing 9eafebc development history. Academics Managers and Super Admins can manage competition resources and dated itinerary sessions through the MFA-gated dashboard. Saving edits returns an entry to draft. Publishing is a separate action. New resources require a competition and either an HTTPS link or a PDF in the private 5 MiB storage bucket. Files use immutable names. Replacing a file detaches the old object from browser access and retains its bytes in storage.

The repository migrations ending in 230000 and 230001 correspond to development versions 20261210142154 and 20261210143141, and production versions 20261210143747 and 20261210143754. Both environments were verified empty after migration. No registration, staff assignment, event setting or backup provisioning was changed.

Development verification included the disposable database regression suite, a rolled-back hosted transaction covering MFA and public visibility of rows and storage metadata, and a 390px loopback browser test covering draft edits, publication, itinerary management and a byte-for-byte PDF transfer using a simulated Storage API. Lint and the account-enabled release build passed. A live signed-in Storage transfer was outside these checks.

## Named participant counter

Admin summary counts nonblank saved participant names across application statuses rather than roster slots. Homepage now uses the existing registeredSeats field (excludes cancelled applications; includes named draft participants). Planned team sizes, capacity, reserved seats and confirmed seats remain unchanged. Development rollback test verified a one-named, two-empty draft adds exactly one participant for both officer roles. Repository migration 20261210233000_named_participant_count.sql maps to development 20261210172932 and production 20261210173014; reconcile before CLI push. Production aggregate at verification: 51 named participants, 141 total roster slots, 138 planned noncancelled slots. No applicant records changed.

## Pass 9D · Event-day management

Based on the reviewed 9C merge d86e7ac. The new event_day_management migration adds officer-scoped lookup, reporting and audited exports. Apply it before deploying the updated check-in dashboard. The existing admission transaction continues to own individual attendance, ID card collection, duplicate prevention and audit writes.

Development checks use synthetic identities, admissions, PDFs and storage objects. Run `npm run test:db` for PostgreSQL authorization, concurrent officer writes and three-bucket encrypted recovery. Run `npm run test:event-day` with Chromium and Poppler's pdftoppm available for the browser flow. This generates a one-page admission PDF, scans its rendered QR through a simulated camera, exercises lookup and network recovery, downloads both CSVs and checks 360, 390, 768 and 1440 px layouts.

### Pass 9D review · 11 December 2026

Synchronized with main at fc902441, retaining the named-participant count fix and its migration. Reviewed explicit Check-in Officer/MFA authorization, confirmed-payment and refund exclusions, existing atomic admission writes and formula-safe CSV export. Hosted development migration 20261210195333 corresponds to repository 20261210230002_event_day_management.sql; do not replay by timestamp. Hosted rollback checks passed for overview, invalid QR, AAL1 and nonstaff denial. Combined frontend preview at b3c89ce was READY. Production was read-only during review (45 applications, 0 confirmed teams, 0 arrivals, 0 check-in officers, intake open). Production migration and release remain pending authorization; no verified production recovery point. Physical devices and live PDF downloads remain unverified.

## Pass 10 · Final refinement and event readiness · 11 December 2026

Pass 10 is based on the reviewed PR #22 head `558fd320`, which includes main `fc90244`. At review, Vercel production was on main. Hosted development has both the named counter and the event-day RPC. Production has the named counter only. No migration was added or replayed. Release the reviewed 9D database change before its frontend. Recheck the live ledger by name and function before applying anything.

The About copy now introduces the organizer-confirmed Expo collaboration. A compact editorial portrait follows the animated About composition. Desktop comparisons placed the portrait on the left and right. The selected text-first composition preserves the tie as the opening focal point and places the caption beside a smaller portrait on phones. The supplied photograph was resized and encoded locally at 480 × 589, 34,298 bytes. The Expo's public description and provincial recognition were checked against the [official Expo](https://www.digitalbalochistanexpo2026.com/?lang=en) and the [Chief Minister's Office](https://cm.balochistan.gob.pk/chief-minister). No attendance or endorsement is asserted.

The public site now follows the system reduced-motion preference until the visitor makes a choice. The check-in desk pauses polling while hidden. The portal clarifies unsuccessful proof uploads. Admission passes omit a hardcoded campus until the organizer confirms the venue. The release build's public entry was 10.72 kB gzip plus a 70.91 kB shared chunk and small loaders. The PDF and QR libraries remain on-demand chunks (189.03 and 47.47 kB gzip).

Verification used isolated PostgreSQL and local Chromium. A draft with one name and two null slots returned one named participant, three intended places and zero confirmations. The role, evidence, finance, academic publication, audit, test-deletion confirmation, concurrent check-in and three-bucket recovery tests passed. The combined browser fixture covered five-width registration, failed saves and photo retries, simulated sign-in, academic PDFs, admission PDFs, QR scans, CSVs and network recovery. Public review passed at ten widths with forward/reverse scrolling, keyboard navigation, deadline boundaries, overflow and automated accessibility checks. The official Expo URL returned HTTP 200. TypeScript, lint and the account-enabled release build passed.

Hosted development verification was a rollback-only officer-access check. Production inspection used read-only deployment, configuration and aggregate storage metadata. No genuine records were used for workflow tests. Physical devices, live OAuth, hosted private transfers and real camera scans remain organizer checks. Production backups, external email and destructive retention remain deferred. Current risks and release order are in [launch readiness](LAUNCH_READINESS.md). Human sign-offs are in the [launch checklist](LAUNCH_CHECKLIST.md). See the [staff desk guides](STAFF_GUIDES.md).

Review captures: [desktop homepage](output/playwright/pass-10/homepage-1440.png), [mobile homepage](output/playwright/pass-10/homepage-390.png), [desktop portrait](output/playwright/pass-10/expo-1440.png), [tablet portrait](output/playwright/pass-10/expo-768.png), [mobile portrait](output/playwright/pass-10/expo-390.png). The full-page captures use reduced motion so both the opening and About compositions are visible.

### Final production release review · 11 December 2026

Reviewed the Pass 10 frontend diff, actual Expo desktop/mobile screenshots and ready Vercel preview of 42b6ec0. Production migration ledger and function/view absence confirmed before applying only event_day_management. Repository 20261210230002 maps to development 20261210195333 and production 20261210201454; do not replay by timestamp. Production metadata after migration verified 45 applications, 51 named participants, 0 confirmed teams, 0 arrivals, open registration, unchanged capacity and deadlines, anonymous event-day RPC denied and direct authenticated roster reads denied. No applicant records modified, no staff role changes. PR #22 merged at a9eefda; PR #23 retargeted to main for final frontend release. Physical-device and live private-transfer testing, check-in staffing, organizer safeguards and production recovery provisioning remain outstanding. No verified production recovery point exists.

## Solo observers · 15 December 2026

Released [guest registration](https://www.balochistanyes.site/registration/?type=observer) from a website-only staging directory based on main at `60e82dc`. Vercel production deployment `dpl_6exuU3PHaaTbfWhi5gYQiziqgKcr` replaced `dpl_5YKxJMuMV8SKjzr4NacWksdiQnMr`. Supabase production applied only `20261215131706_solo_observers.sql`. Earlier migrations were mapped by name to their recorded production timestamps in the temporary release directory. No earlier migrations were replayed or history repaired. Hosted development was unchanged.

The observer form collects name, email and phone, with one record per normalized email per edition. The database fixes the fee at PKR 2,000 and checks the edition opening window. Observer registrations, payments and attendance are tracked separately from competing teams. Organizers handle email directly. See the [staff guide](STAFF_GUIDES.md#solo-observers).

Build, lint, disposable database tests, synthetic observer and event-day browser tests and compiled release checks passed. Run `npm run test:observers` with Chrome and `pdftoppm` available to test the guest flow, payment, pass download, QR scan and manual lookup. The live form and team sign-in were checked at 390 and 1440 px with successful form submission intercepted. A rollback-only production transaction accepted a synthetic guest. No synthetic observers remained. Anonymous staff access was denied. No new security advisor warnings appeared. No real transfer, email delivery or physical camera was tested.

### Observer ID photos · 15 December 2026

Published Vercel deployment `dpl_9PeuEmNRX6VMCQRMuhFR9nPo2piz`, Supabase function `observer-registration` and production migration `20261215140054_observer_identity.sql`. The guest form requires a name, email, phone, birth date and a CNIC, passport or B-form photo. Institution is optional. Browser compression and server re-encoding remove metadata. Only the worker can submit to the database. Photos are encrypted separately from registration details with a key held in Vault. Existing registrations can use one-time completion links from the [staff panel](STAFF_GUIDES.md#solo-observers). Photo retention requires manual cleanup.

Local database, Deno image processing, observer browser, compiled release, build and lint checks passed. Production verification covered a rollback-only encrypted photo round trip, rejection of a corrupt file and a fabricated completion link, denied anonymous access to staff data and the direct database writer, and the live guest flow at 390 and 1440 px with the successful submission intercepted. Team sign-in remained available. Security advisor warnings were unchanged. No test records remained and no email was sent.
