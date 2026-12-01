# Monument Tie · Public visual system

## Brand and composition

The selected poster keeps the supplied BYES wordmark in the masthead and the existing 452 × 1400 transparent red origami tie at its original aspect ratio. The hero centers the tie on the vertical axis with zero rotation. Closely spaced BY and ES letter groups sit behind its blade. The full summit name, serif headline and registration guide occupy the lower margin.

The supplied SVG references informed the cream field, restrained straight diagonal rules, copper market trace and navy About composition. The flat red emblem in About reproduces the supplied tie polygons. The graph carries no market values. The social sharing image is a 1200 × 630 crop of the original BYES logo artwork.

## Palette and type

| Role | Treatment |
| --- | --- |
| Opening poster | Warm stock `#eee8db`, ink `#1e2d36`, original red tie |
| Public pages | Paper `#f6f1e7`, navy `#172733`, fine neutral rules |
| Registration | Red `#ab3027` for primary controls, muted copper `#d6b899` for the fee strip |
| Display | DM Sans Variable for the monumental acronym, Instrument Serif regular and italic for editorial headings |
| Supporting text | DM Sans Variable for interface and prose, IBM Plex Mono for small edition labels and timer figures |

## Signature motion

`src/concepts/A.tsx` uses Motion’s scroll values and transforms. Native scrolling drives the two letter groups apart, softens the ink, shifts the diagonal lines and draws the graph. The desktop poster has a short CSS sticky interval capped at 130 px. Reverse scrolling restores the opening composition. Motion values update the graphic without a React state update on every scroll event.

Phone layouts release the sticky hold, keep the letters and background fixed and retain a short graph reveal. Reduced-motion mode removes the hold and transforms and displays the complete graph. The registration guide remains directly accessible in the masthead.

## Public components

- The sticky masthead switches to a disclosure menu on smaller screens. Escape closes the open menu and restores focus to its button.
- The copper registration strip groups team rules, fees and the date-aware countdown. The timer avoids per-second announcements in assistive technology.
- About uses a navy editorial spread and the flat tie emblem. The itinerary uses a timetable, the study hub uses a printed guide motif and FAQs use native expandable disclosures.
- Approved committee portraits share a 4:5 crop, name and role. Render all committee members in one section. Use the typed content collections for schedules, resources, sponsors and committee data.
- The registration guide uses native radio controls for team size. Both fee totals appear together, with per-participant prices and the submission-date rule.
- The final invitation returns to navy, copper and large serif type. The footer repeats the supplied wordmark and confirmed Instagram handle.

## Layout verification

Review the entire page at phone, tablet and wide desktop sizes. Check the tie’s center and aspect ratio, header anchor clearance, FAQ focus, calculator totals and date-state transitions. Current captures are in `output/playwright/pass-2/`.
