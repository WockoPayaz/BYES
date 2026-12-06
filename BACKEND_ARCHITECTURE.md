# BYES backend foundation

PostgreSQL owns event policy, prices, admission and state. The static event information in src/event.ts allows the public site to remain independent. Any future paid or capacity-sensitive action must use database settings. Pass 3 permits public edition reads and authorized account reads. Trusted registration writers and file signing are deliberately internal until the corresponding interfaces and content validation are approved.

## Relations

| Relation | Purpose |
| --- | --- |
| profiles, private roles | Auth UUID mapped to a minimal profile; independent, revocable staff assignments |
| events, private event_settings | Edition limits, local calendar, dates, prices, capacity, public contact; separate bank instructions and admission policy |
| applications | One leader per edition, state, original submission instant, price snapshot, reserved seats and backend registration ID |
| participants | Roster and age evidence subject, including exactly one leader at submission |
| private eligibility_documents, payments | Verified evidence/receipt references. UUID object names, separate private buckets |
| private reviews | Eligibility and payment decisions with reviewer and time. Each payment attempt has its own review |
| status_history, notifications, private audit | Append-only state changes, recipient-only notification codes, minimal administrative audit events |

Foreign keys restrict deletion of evidence-bearing records. A profile with an application cannot be deleted by cascading Auth deletion. Staff assignments and notifications follow their profile. Handle post-event erasure through the reviewed retention workflow. Mutable records have updated timestamps; decisions and history are append-only.

## Admission

The default edition is closed. Dates include the entire local deadline date; the first regular instant is December 16 at midnight Karachi time and the first closed instant is December 18 at midnight. No bank or payment deadline is seeded. Complete initial applications provisionally reserve individual seats, a policy awaiting organizer confirmation. An operator can pause reservations via event settings. Atomic edition updates serialize admission. Age uses the original local submission date and calendar years. Server-generated integer PKR pricing survives corrections and late payment. Correction submissions retain team size and are currently subject to the closing date; confirm the correction window before launch. IDs use an edition prefix and sequence and can have gaps.

## Transition matrix

| From | To | Actor and conditions |
| --- | --- | --- |
| Draft | Submitted or waitlisted | Leader, complete eligible roster and validated evidence, open edition. Full capacity rejects unless waitlisting is enabled |
| Waitlisted | Submitted | Registration officer with MFA promotes oldest complete application when the entire team fits |
| Submitted | Under eligibility review | Independent registration officer |
| Under eligibility review | Changes required, rejected or approved awaiting payment | Independent registration officer records decision |
| Changes required | Submitted | Leader corrects roster, eligibility rechecked; original price and seats retained |
| Awaiting payment or payment changes required | Payment submitted | Leader, new validated combined receipt |
| Payment submitted | Payment changes required or confirmed | Independent finance officer, one review per receipt |
| Active unconfirmed application | Cancelled | Its leader or super administrator; releases seats |
| Rejected, cancelled, confirmed | Terminal | No ordinary amendments |

Super administrators with MFA may perform officer operations, including the independent-review requirement. Rejection releases seats; confirmation retains them. Changing a confirmed roster is rejected by a database trigger. Waitlisting is off by default. Draft creation, real uploads and application processing endpoints are deferred. Exceptional refunds require administrative approval; Pass 3 contains no refund execution.

## Environment and tests

The development harness provisions temporary PostgreSQL, supplies minimal Auth/Storage platform contracts and executes the same migration files. It never accepts a remote database URL. Optional standalone PostgREST exercises HTTP grants and rows. Browser auth tests use the real JS SDK against synthetic identity-provider responses. Hosted Auth, object storage and provider configuration require separate checks. Setup and verification steps are in [SUPABASE_SETUP.md](SUPABASE_SETUP.md).

## Pass 4 participant workflow

The public site remains static. On configured loopback hosts the registration guide links to the Google sign-in and participant portal. The portal invokes public.registration with read, start, save, submit or cancel. Its private implementation derives the owner and confirmed email from Auth, selects edition 2026, and locks the application before editing. Mutations carry the displayed team ID and server-issued revision. A stale revision requires reconciliation. The browser serializes debounced writes, checks for committed responses lost in transit, and flushes before changing steps or leaving. A saved backend draft survives logout. Unacknowledged offline edits require the tab to stay open.

The private registration_details relation holds the team name, leader phone, revision and authority timestamp. Participant slots have stable IDs and positions, with position one assigned to the leader. Institution is optional. A private candidate can provide a grade without a school. A participant outside education may omit grade. The draft accepts incomplete fields. Submission checks required data, contact numbers and authority, then delegates age, evidence, price, capacity, reservation and status changes to the existing atomic admission function. A repeated completed submission returns the existing receipt. Corrections retain original price, submission day and roster count. Cancellation uses the existing lifecycle transition and releases seats.

The registration-proof Edge Function authenticates the bearer against hosted Auth. Its service-only RPC binds the verified owner to the participant and locks the parent application. The worker reads bounded bytes, inspects the format, decodes and re-encodes a single raster image before writing a fresh backend UUID to the sealed age-proof bucket. A second lock checks revision, ownership, state, registration availability, the upload intent and Storage metadata before associating the new object. A failed replacement preserves the prior evidence. Preview streams authorized bytes with no-store. Browser clients never receive object paths or signed storage URLs.

Replaced and removed objects enter a private deletion queue. All upload intents expire after an hour if finalization never succeeds. The worker drains overdue entries after successful mutations. Idle maintenance uses the operator sweep described in SUPABASE_SETUP.md. Claimed objects cannot be finalized. Simultaneous finalization and cleanup serialize on the queue row.

## Pass 5 staff administration

The loopback admin dashboard authenticates through the existing Google and TOTP flow. Its public RPCs run as the caller and delegate to restricted implementations in the unexposed schema. The staff case index applies edition and stage visibility before detail reads, search, paging and export. Registration staff see edition-wide aggregate counts and their registration-stage cases. Finance staff see their finance-stage totals and cases. Super Admins see the whole edition. Other staff roles retain their assigned shell access.

The seat ledger counts confirmed seats separately from active unconfirmed reservations. Available seats equal edition capacity minus both counts. The participant metric counts roster slots, including saved drafts. Early and regular totals use the category captured at original submission. Queue order and date filters use original submission times, with calendar dates interpreted in Karachi. The CSV contains only registration code, team name, state, size, submission time and locked category.

An officer selects a participant from the detail view. Each decision includes the displayed version, a reason and explicit confirmation. The database locks the application and checks independence, role, MFA, version and stage before writing. The first decision starts eligibility review. A participant can receive one decision per review round. A correction returns the team to its leader, and an ineligibility decision rejects the team. Resubmission starts a fresh review round and preserves the historical decisions. A named correction permits identity-field corrections for that slot. Team approval checks all members and current evidence before invoking the existing payment-gating transition.

Rejection and cancellation release the existing reservation. Promotion locks the edition and verifies that the existing FIFO operation selected exactly the displayed team. A different selection rolls back. There is no independent seat override. Notifications and state changes commit together. The leader's registration snapshot includes their team's notices and the original timeline.

Super Admins can assign and revoke roles for a verified account and operate the existing edition registration switch. Role changes serialize on the assignment table and compare the displayed role set. The edition switch compares the displayed edition version. Each operation records its reason in the audit ledger.

## Pass 6 manual transfers

The participant portal reads the locked application price and the current bank revision through finance_action. A Super Admin at AAL2 appends each revision. The receipt uses the existing image-normalization worker and its own sealed bucket. The worker authenticates the caller, prepares an opaque key under the caller’s database identity, validates the bytes and uploads a JPEG. Submission consumes a nonexpired upload for the same application and version and saves the displayed bank revision, transfer fields and validated receipt together. Each correction creates a new attempt. Unsubmitted uploads expire after one hour for cleanup. This is an upload lease, not a payment deadline.

The application row serializes submission, cancellation and review. Each attempt has at most one final review. Approval requires an independent AAL2 officer, an explicit bank-record check, a separately entered bank credit matching the locked total, and a bank reference. Unique indexes enforce one verified credit per team and one use of a normalized verified reference. Confirmation preserves the existing seat reservation. A terminal payment rejection releases it. Notifications, status history and audit events share the decision transaction.

The finance report uses the 2026 edition, locked pricing category and latest attempt. Verified revenue is gross bank-verified credit. Exceptional refunds are shown separately. Outstanding PKR includes eligible teams still awaiting transfer or verification. The review queue is oldest receipt first. Export uses the same filtered scope and CSV formula escaping.

## Pass 7 portal and communications

The registration snapshot now includes current-round member decisions and owner-scoped notification titles and read times. The existing lifecycle writers still emit their original notices. Additional triggers cover submissions, the start of review and exceptional refunds. Each new notice creates one private mail job in the same transaction. No provider request occurs inside a business transaction.

Super Admins save announcement drafts for the current edition. Preview resolves the selected audience. Publication locks the draft, resolves recipients again, checks the confirmed count and inserts each portal notice once. Publication and audit share the transaction. An individual audience uses the registration ID. All applicants means submitted applications, including those that later reached a terminal state.

The trusted Node worker accepts an injected provider adapter. Its Resend adapter sends generic branded updates with a portal link and stable idempotency key. The service-only claim RPC obtains a verified Auth email, leases one due row with SKIP LOCKED and returns only the delivery fields. Accepted means provider acceptance. Retryable failures use bounded attempts and a 22-hour retry window inside the provider’s 24-hour idempotency period. Held jobs are never automatically released. Follow LAUNCH_CHECKLIST.md for configuration.

## Release preparation

Production has a separate Supabase project and explicitly scoped configuration under release/supabase. The root CLI configuration remains for development. Never use unqualified hosted commands. Migrations supply the edition defaults without test seeds. Retry-After now has an 86,400-second ceiling in Node and a numeric clamp before the SQL integer conversion. The release browser checks build isolated variants and intercept OAuth navigation. The recovery tool snapshots application and Auth records in one read-only transaction and separately archives private Storage bytes. Restoration stages records in a fresh isolated schema for reconciliation.
