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
