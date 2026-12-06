# BYES security model

## Boundaries and permissions

The browser uses a project URL and publishable key. The session comes from Supabase Auth. PostgreSQL reads auth.uid() and the signed assurance level, then looks up staff assignments for each request. Signup metadata never creates roles. A leader signs in on behalf of the entire team. Child participants do not need accounts.

| Principal | Available data and authority |
| --- | --- |
| Anonymous | Public edition settings only |
| Leader | Own profile, application, roster, history and notifications. Own team's bank instructions only after eligibility approval |
| Registration officer at AAL2 | Eligibility review and associated rosters; the internal signer may authorize age evidence |
| Finance officer at AAL2 | Payment review and combined receipt evidence. No roster birth dates or identity images through the staff role |
| Academics manager, content manager, event staff | Staff shell at AAL2. No sensitive business capability by virtue of these roles |
| Super administrator at AAL2 | Officer operations, enabling an edition and authorized file review. Independent review required even for super administrators |
| Trusted operator | Controlled initial bootstrap, migrations, private maintenance and evidence deletion |

Table access requires both a grant and a permissive RLS policy. Named staff privileges are cumulative when an operator deliberately assigns multiple roles. A user who is also a leader retains their independent ownership rights. Comparatively sensitive bank settings, role assignments, reviews, storage references and audit entries are in an unexposed schema. Client roles have no direct business-table writes. Private writer functions are uncallable by ordinary clients. Restricted definer functions have an empty search path, qualified object references, explicit grants and ownership or role checks. The privileged database connection and service key remain server-only. Retain only public as an application Data API schema. Review grants and Supabase advisors when applying to a real project.

The bootstrap function locks assignments and allows one verified profile to become the initial super administrator. AAL1 sessions cannot exercise staff roles. Verify TOTP enrollment, recovery procedures, access revocation, least-privilege assignments and organizer identity before any production use.

## Documents and receipts

Both buckets are private. A restrictive storage policy blocks all ordinary client operations, including object listing and writing, even if another permissive object policy exists. Pass 3 contains no upload endpoint or signing endpoint. Metadata is separate from team listings. Internal file authorization checks the user and document class and records an opaque record ID for audit.

For a later upload worker, authenticate the user and match the application, participant and editable state. Issue a fresh backend UUID. Accept only PNG and JPEG up to 2 MiB; aim for approximately 500 KB after client-side image compression while retaining readable names and dates. Enforce the size before decoding, reject multiple frames and excessive decoded dimensions, inspect the signature, fully decode, then re-encode to strip metadata. Set the trusted MIME type from the decoded image. Only mark validated_at after successful validation and a confirmed object write. Scope receipt attempts to their team and state. Client file names, extensions, declared MIME types and compression are insufficient evidence of safe content. This design still requires a working validator, cleanup for partial writes and adversarial input tests before collection.

Use an authenticated service to authorize each view. Issue a signed URL with a proposed maximum lifetime of 60 seconds, or stream the bytes with no-store. Keep signed URLs out of application logs, history pages and exports. A signed URL is a bearer credential until it expires. Do not permit unrestricted listing, public URLs or arbitrary paths. Redaction of unrelated identity numbers, addresses and other irrelevant details should be encouraged; retain visible name and date of birth for eligibility review.

## Draft privacy notice for organizer review

BYES plans to use the team leader's sign-in identity to manage the application. For each participant the proposed registration collects their name, date of birth and limited eligibility evidence. The institution field is optional. Payment verification uses one team receipt. BYES does not require a separate full CNIC, passport or B-form number field. Eligibility and finance reviewers see the evidence needed for their duties. Supabase provides hosted infrastructure and Google provides the initial sign-in method. Actual collection remains closed.

Before collecting data, publish the responsible organizer, contact or rights-request channel, purposes, access arrangements, retention periods, vendor processing location, participant rights and the process for young people and guardians. Obtain safeguarding and jurisdiction-specific review. No parental consent form is currently planned. Approval of the applicable safeguards is still outstanding.

## Retention and operator procedure

The organizer must approve separate periods for identity evidence, receipts, application records, financial review history, account records, backups and minimal audit events. Keep identity evidence only through the approved verification or appeal window. Determine financial retention separately. Confirm the actual Supabase region and backup schedule against the selected plan before promising a deletion date.

After the event and approved retention period, an authorized operator selects eligible UUIDs in a private maintenance job. For each UUID, call purge_identity with finish=false to block new signed access and record the request. Delete the returned object via the **Storage API**. Retry safely after failure. Call the function with finish=true only after the object is absent. PostgreSQL checks storage metadata, clears the reference and records completion. Verify the purge manifest with opaque IDs. Never delete hosted storage rows directly with SQL. No scheduled purge or document collection is enabled in this pass.

Client errors should be generic. Exclude auth callback parameters, provider tokens, signed URLs, personal details and receipt content from telemetry. Serve with HTTPS outside loopback, no third-party analytics on account pages and reviewed no-store headers before offering sensitive responses. Do not copy real registration data into development.

The hosted public read RPCs execute as the caller. The authenticated role can read only its own role assignment, and the private column grants for bank instructions require an eligible application owned by the caller. Elevated functions for private workflows remain outside the exposed API schema.

## Pass 4 implemented controls

The Pass 3 statements about future upload and draft endpoints describe the earlier checkpoint. The development portal now uses the registration and registration-proof interfaces described in BACKEND_ARCHITECTURE.md. Private table grants, direct Storage denial, Google-only authentication, staff MFA and the public deployment's loopback gate remain in effect.

Draft access checks confirmed Auth email and ownership, independently of staff roles. Team IDs and revisions bind writes to the displayed application. The worker derives the owner from a verified bearer. User input cannot select a bucket or object key or mark evidence validated. The image endpoint accepts single-frame JPEG or supported PNG within 2 MiB, bounds decoded dimensions and pixel count and re-encodes to JPEG. The browser compresses photos towards 500 KB and offers local preview. Server byte limits apply independently. Camera selection depends on device support. Upload progress reaches verification before the server reports success. Expired credentials, stale writes and failed uploads leave the last committed draft available.

The review step explains private eligibility processing and asks the leader to confirm authority for all members. The organizer still needs to approve the safeguarding procedure, privacy contact, retention periods, vendor arrangements and responsible reviewers before collecting real documents. No parental consent form has been introduced. The development edition remains closed.

## Pass 5 staff review controls

The application verifies Google sessions through Auth and checks staff assignments and signed AAL2 on each privileged database call. Review officers cannot decide their own application. Finance-only sessions cannot open age evidence or read member details through the dashboard. The export RPC shares the case selection rules and returns an allowlist of operational fields. The CSV writer quotes fields and escapes spreadsheet formula prefixes.

For a staff preview, the existing worker validates the bearer with Auth, reads the assurance claim from that same signed token and supplies the verified actor to a service-only bridge. PostgreSQL checks current assignments, independent review, document validity and the team's stage, then invokes the existing audited file authorizer. The worker streams the bytes with no-store. The browser revokes the temporary object URL on close, tab hide, unmount or after 60 seconds. Zoom and rotation affect only the displayed image.

Staff decisions, their reasons and their targets are recorded in private audit history. Audit rows reject update, delete and truncate. Historical Pass 3 and Pass 4 entries may lack reasons. An application decision and its member decision, notification and seat effects share a transaction. Leaders can read only their own notices. Staff should write participant-facing reasons without identity numbers or unnecessary personal details.

Role management requires an independent Super Admin at AAL2. The database locks assignments, rechecks authorization, denies self-edits, checks the expected assignments and protects the last Super Admin. Removing a staff assignment takes effect on subsequent privileged calls. Production account access still requires a separate deployment decision and approved privacy and safeguarding arrangements.

## Pass 6 finance authorization

A team leader can access transfer instructions only after eligibility approval. Registration and finance assignments retain separate permissions. The private receipt worker verifies the session and passes the original signed token to the finance RPC, which checks ownership or the current finance assignment and AAL2. Preview streams a private JPEG with no-store headers. Receipt keys grant no direct bucket access. Audit records use opaque IDs. Officers should use the reason field for the decision, keeping bank details and personal identifiers in their dedicated fields.

A receipt and client-reported amount never authorize confirmation. The reviewer must independently check bank records. The application lock, single-review index, unique verified bank reference and unique confirmed team protect concurrent decisions and revenue. A retry of the same committed review is idempotent. A Super Admin can record an already approved exceptional refund with an amount and reason, once per payment. BYES never moves the funds. Scope storage cleanup to expired upload leases and retain submitted receipts under the organizer’s financial retention policy.

## Pass 7 communications

The team leader alone controls their notification read state and can download a confirmation only while their team is confirmed. The document contains the event, edition, team name, ID, size, fee and confirmation timestamp. No personal roster details or evidence are included.

Drafting, preview, publication and the delivery summary require Super Admin and AAL2. The mail queue, settings and verified destination lookup are private. Only the service role can claim or acknowledge deliveries. Announcement text and individual correction reasons stay in the portal. Templates contain no private links or arbitrary organizer HTML. No provider credentials, email addresses or message bodies are logged by the worker. Existing lifecycle decisions complete independently of mail transport.

The hosted leaked-password-protection warning concerns password-based accounts. The project uses Google sign-in, with Google managing passwords. Keep email/password authentication disabled and reassess password safeguards before any authentication-policy change. [Supabase password security](https://supabase.com/docs/guides/auth/password-security)

## Pass 7.5 production boundary

Release builds use an explicit project URL and production-only key. The browser requires the exact approved HTTPS origin. The worker checks its own Supabase project URL and allows the approved Vercel origin there. Direct requests without Origin still require a verified JWT, an authenticated owner or an authorized AAL2 role, and database enforcement. CORS only limits browsers.

The production Data API exposes public only. Private buckets retain restrictive policies. Keep RLS and the append-only audit trigger enabled. Registration and mail are separate switches. Production email login is disabled. The production security advisor returned no findings. The earlier development leaked-password warning remains relevant if password authentication is ever introduced.

Keep OAuth secrets in Supabase Auth, storage credentials in the trusted operator environment and backup keys in a separate vault. Exclude request headers, callbacks, receipt details and private objects from telemetry. Recovery extracts contain authentication and safeguarding data. Use a restricted encrypted volume and destroy recovery working copies after reconciliation.
