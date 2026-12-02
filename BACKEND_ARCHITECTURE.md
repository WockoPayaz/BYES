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
