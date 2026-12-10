# BYES 2026 · Public website

## Current production scope · 10 December 2026

Registration is open. Leaders can resume a draft, respond to named participant corrections, submit a combined transfer after eligibility approval and follow the decision in the portal. Registration and finance officers with MFA can read applications across stages and claim teams for outreach. Registration officers decide eligibility, including documented early draft rejection. Finance officers reconcile credits. The homepage counts named participants, including those in unfinished drafts. Planned places, reserved seats and confirmed payments are separate measures. The pass-by-pass sections below describe the system at each handoff.

## Pass 8A scope

Monument Tie is the selected public identity for the Balochistan Youth Entrepreneurship Summit. The static homepage introduces the summit, explains team entry and links to a dedicated registration guide. The implementation uses React, TypeScript, Vite, Tailwind, Motion and locally hosted assets. It can run on free static hosting.

## Confirmed registration policies

| Topic | Policy |
| --- | --- |
| Team size | 3–5 participants in total, including one leader |
| Age | Maximum 25 inclusive on the application submission date |
| Age verification | CNIC, B-form or passport |
| Institutions | Mixed-institution teams and private candidates are allowed |
| Admission | First come, first served, subject to an configured capacity of 200 participants at the Pass 10 review |
| Assessment and consent | No screening assessment. See LAUNCH_READINESS.md for safeguarding requirements |
| Early bird | PKR 2,500 per participant through December 13, 2026 |
| Regular | PKR 3,000 per participant. Registration closes December 18, 2026 |
| Pricing basis | The registration submission date determines the rate |
| Payment | After eligibility approval, the leader receives an IBAN and makes one combined bank transfer. BYES manually verifies it |
| Refunds | Only in exceptional circumstances |
| Changes | No member changes after registration confirmation |
| Timezone | Asia/Karachi |
| Official Instagram | @balochistanyes |

The homepage and guide share six steps from team formation to check-in. Returning leaders can go directly to /portal/ with the same Google account.

## Dates and availability

BYES runs 22–23 December 2026. Every team competes in Investomania, Marketing Madness and CartCraft. Session times remain unpublished. Production loads registration_info on entry and fails closed if unavailable. Pricing and eligibility depend on submission, independent of event dates. The early and final cutoffs are 14 and 19 December at 00:00 PKT respectively.

## Public destinations

| Destination | URL | Current content |
| --- | --- | --- |
| Homepage | `/` | Monument Tie poster, registration information, countdown and final invitation |
| About BYES | `/#about` | Summit purpose and the participant’s role in a team |
| Itinerary | `/#itinerary` | Timetable component and forthcoming schedule notice |
| Study resources | `/#study` | Publication notice for approved guides, rules and reference documents |
| Registration | `/registration/` | Team requirements, interactive calculator, process and confirmation policies |
| FAQs | `/#faqs` | Twelve expandable answers covering confirmed policies |
| Sponsors | `/#sponsors` | Published sponsors and partners |
| Our team | `/#team` | One combined organizing committee section |

Venue, detailed programme, academic materials and committee identities await approved content. Typed publication arrays remain empty until supplied. Reference artwork informed composition only.

## Historical Pass 2 handoff

The intended product includes team applications, eligibility and payment verification, participant accounts, study material management and an administrative dashboard. The public site collects no application, document or payment data. The next step is organizer review of Pass 2 before backend work.

## Pass 3 · Development backend

The development edition uses database-owned prices, age and capacity rules, a closed registration switch, an optional waitlist and inclusive Karachi deadlines. Only leaders need accounts. Confirmed team membership is locked. The public registration guide stays informational. Locally configured account pages use Google OAuth with PKCE as the sole sign-in method. Staff access uses server-side role assignments and MFA. Document collection, payments and the registration interface await later review.

See [backend architecture](BACKEND_ARCHITECTURE.md), [security and draft retention policy](SECURITY_MODEL.md) and [development setup](SUPABASE_SETUP.md).

## Pass 4 · Team applications in development

The participant portal supports a four-step leader application, backend draft recovery, one private age image per participant, review with authority confirmation, and the application lifecycle timeline. Institution is optional for all participants. Education status supports enrolled students, private candidates and people outside education. Contact uses the leader phone for the leader and one phone for each other member. There is no identity-number field. Eligibility approval unlocks the existing bank instructions. Payment submission and organizer interfaces belong to later passes.

The 2026 edition stays closed. Capacity reservation on complete submission, the correction window, privacy and safeguarding arrangements, retention and the operational owner of private-file cleanup require organizer review before launch.

## Pass 5 · Administration and eligibility in development

The protected dashboard provides edition totals, a review queue, scoped search and CSV export. Independent registration officers review individual participants and approve complete teams. Leaders receive correction instructions and application decisions in their portal. Approval unlocks the team's payment instructions. Rejection and cancellation release seats through the existing lifecycle. Super Admins manage staff assignments and the existing development registration switch. Receipt collection and finance verification remain later work.

## Pass 6 development implementation

After complete eligibility approval, the leader receives versioned bank instructions for a single team transfer and submits one receipt with its transaction date, reference, amount and payment method. The locked early-bird or regular price applies regardless of payment date. Finance officers manually reconcile credits and can confirm, request a corrected submission or reject an invalid payment. The leader receives the decision in the portal. Super Admins manage bank instructions and record approved exceptional refunds. Public registration remains closed.

## Pass 7 development implementation

Leaders see current-round verification, next steps, durable notices with read state and a downloadable confirmation for a confirmed team. Super Admins can preview recipients and publish scoped portal announcements. Transactional email is implemented behind explicit organizer activation. Launch preparation and remaining approvals are tracked in LAUNCH_CHECKLIST.md.
