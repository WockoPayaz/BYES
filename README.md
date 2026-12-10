# BYES 2026 · Public website

Pass 2 expands the selected Monument Tie identity into the official public website and a registration information page.

## Run locally

Use Node 22.12 or later. From the project root:

```sh
npm ci
npm run dev
```

Open the [homepage](http://127.0.0.1:5174/) or [registration guide](http://127.0.0.1:5174/registration/). The calculator is interactive. Production registration is open. Eligibility review precedes payment instructions and manual reconciliation.

## Validate and build

```sh
npm run typecheck
npm run lint
npm run build
npm run preview
```

Vite prints the production preview URL. Both pages have static HTML entry points, search descriptions and sharing metadata. Cloudflare Pages can serve the `dist` directory using `npm run build`. Once the production origin is known, set `VITE_SITE_URL` to that origin before building to emit absolute social image URLs. Assets, including fonts, are hosted with the site.

## Browser review

Keep the dev server running. In a second terminal run:

```sh
npm run review
```

The script uses local Chrome on Windows, an executable supplied in `BYES_BROWSER`, or Playwright Chromium. To install the latter, run `npx playwright install chromium`. Set `BYES_URL` to review a different local origin.

The review exercises both pages at 360, 390, 768, 1024, 1440 and 1920 px. It checks native scrolling in both directions, reduced motion, keyboard menu interaction, FAQ disclosure, all calculator sizes, both Karachi cutoffs, overflow and selected automated accessibility rules.

| Capture | Desktop | Phone |
| --- | --- | --- |
| Homepage | [1440 px](output/playwright/pass-2/homepage-1440.png) | [390 px](output/playwright/pass-2/homepage-390.png) |
| Hero | [1440 px](output/playwright/pass-2/hero-1440.png) | [390 px](output/playwright/pass-2/hero-390.png) |
| Registration guide | [1440 px](output/playwright/pass-2/registration-1440.png) | [390 px](output/playwright/pass-2/registration-390.png) |

The [scroll transition capture](output/playwright/pass-2/scroll-transition.png) shows the poster during its release.

## Maintain the site

- `src/event.ts` holds confirmed event rules, prices, the timezone and configurable cutoff instants.
- `src/public/content.ts` holds typed itinerary, resource, sponsor and committee collections, the registration process and FAQ copy.
- `src/concepts/A.tsx` contains the selected poster. `src/public/Sections.tsx` and `src/public/Registration.tsx` render the public content.
- `src/components/Summit.tsx` contains shared navigation, tie artwork, registration links and footer.
- `archive/pass-1/` preserves the design exploration source outside the active entry points. Previous screenshots remain in `output/playwright/`.
- [Project specification](PROJECT_SPEC.md), [design system](DESIGN_SYSTEM.md) and [progress](PROGRESS.md) record the current scope, visual choices and next decisions.

## Pass 3 development backend

Start with [Supabase setup](SUPABASE_SETUP.md) for the project connection, Google provider and local environment. The normal public site requires no keys. Development-only account entry points are /login/, /auth/callback/, /portal/ and /admin/. Keep all dev credentials out of production deployments.

Run npm run test:db for disposable PostgreSQL 17 tests, optionally with BYES_POSTGREST set to an official PostgREST executable for direct REST checks. Run npm run test:auth for local browser tests using synthetic Auth responses. npm run review still exercises the public site. The database contracts and policy decisions are documented in [architecture](BACKEND_ARCHITECTURE.md) and [security](SECURITY_MODEL.md).

## Pass 4 registration review

The configured development portal is available at `/portal/`. Public registration remains closed. The [verification record](PROGRESS.md) and [development setup](SUPABASE_SETUP.md) describe the tests and operator workflow.

| Wizard step | 390 px | 1440 px |
| --- | --- | --- |
| Team | [Phone](output/playwright/pass-4/team-390.png) | [Desktop](output/playwright/pass-4/team-1440.png) |
| Participants | [Phone](output/playwright/pass-4/participants-390.png) | [Desktop](output/playwright/pass-4/participants-1440.png) |
| Documents | [Phone](output/playwright/pass-4/documents-390.png) | [Desktop](output/playwright/pass-4/documents-1440.png) |
| Review | [Phone](output/playwright/pass-4/review-390.png) | [Desktop](output/playwright/pass-4/review-1440.png) |

[Submitted application in the participant portal](output/playwright/pass-4/submitted-1440.png)

### Pass 8B registration workflow

Select the document type before choosing a JPEG or PNG. Camera, gallery and desktop selection start the same private upload immediately. Wait for “saved securely” and preview the saved image to check readability. A replacement keeps the previous evidence until the server commits the new image. Retry uses the compressed selection held in the open tab. If the saved version changed during a transfer, inspect the saved image before choosing another. Reloading recovers the server draft and committed evidence. Unsaved photos must be selected again after reload.

The portal refreshes on return or focus and has a Refresh status button. No polling runs during editing. For corrections, use Make Corrections, update the named participant and resubmit. Payment corrections link to the transfer form. Eligibility review still requires independent review and approvals in the current round. Finance still requires manual bank verification.

Run npm run test:registration for synthetic browser, replacement, recovery and correction accessibility checks. For the full local worker, review and payment flow, follow the PostgREST and Deno setup in SUPABASE_SETUP.md. Historical screenshots above may show earlier controls.
