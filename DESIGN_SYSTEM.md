# Monument Tie · Public visual system

## Opening composition

The masthead uses the supplied BYES wordmark. On the cream poster, the two halves of the oversized BYES acronym frame the vertical axis of the original 452 × 1400 transparent red tie. Keep the artwork upright and preserve its folds, proportions and colour. The summit name and edition sit on the upper margin. The lower margin pairs the headline with a solid registration link. Copper diagonal rules and an engraved market trace carry through the background. The trace is illustrative and has no associated market data.

## Palette and typography

| Use | Treatment |
| --- | --- |
| Opening | Cream stock `#eee8db`, ink lettering `#152731`, original red artwork |
| About | Navy `#162934`, cream type `#f4ebda`, copper `#dab998` |
| Registration ledger | Buff paper `#e6d5ba`, dark countdown field `#26343a` |
| Closing poster | Campaign red `#a62f25` and a cream diagonal behind the tie |
| Campaign type | DM Sans Variable in heavy weights for the acronym and large statements |
| Editorial type | Instrument Serif in regular and italic for emphasis and changes of pace |
| Functional type | DM Sans for reading and controls, IBM Plex Mono for labels and numerical details |

The 1200 × 630 sharing image uses the original BYES logo artwork. Reuse the cropped wordmark for the study folio. Use the same transparent tie image in the hero, About and closing poster.

## Hero to About

A single sticky stage contains the cream poster, the navy About panel and one red tie. The wrapper centres the tie in CSS. Its image owns the animated transform. Shrinkable letter tracks share the centre axis, and symmetric scrollbar gutters preserve the window centre with classic desktop scrollbars.

A native CSS view timeline drives the word split, rising panel, tie and masked heading. Its containment range starts under the masthead and ends at the stage release. The copper graph and diagonals stay printed on the paper. A ResizeObserver reads untransformed layout anchors only when their sizes change and caches the final tie translation and scale. Browsers without view timelines seek the same paused keyframes from native scroll progress. Selecting Reduce motion presents ordinary stacked sections and persists across visits.

## Section conventions

- **Registration** uses a ruled ledger. Large fee figures sit beside smaller currency labels. The dark countdown uses tabular figures. Larger time units transition briefly on change, while seconds remain steady in their column. The timer avoids per-second screen-reader announcements. The guide retains native team-size controls and both price totals.
- **Programme and study** share a spread on desktop and stack in reading order on phones. The ruled programme accommodates real times and activities. A printed navy folio identifies the study collection. Empty collections display publication notices.
- **FAQs** use native disclosure controls with a thin rule, visible keyboard focus and an expanding answer. Browsers without intrinsic-size animation retain native disclosure behavior. Reduced motion removes the transition.
- **Sponsors and committee** share a compact editorial spread. Populate the existing typed collections when approved logos, portraits, names and roles are available. Keep the committee together and crop portraits consistently.
- **Closing invitation** pairs a large stacked headline with a crop of the original tie crossing a cream diagonal. Keep the registration link clear of the image on phones. The footer repeats the wordmark and official Instagram account.

## Browser review

Run `npm run review` against the local site as described in the README. Check forward and reverse scroll, mid-sequence resize, live motion preference changes, keyboard disclosures and the calculator. The [Pass 2.5 review captures](output/playwright/pass-2.5/) include normal-motion hero and sequence frames. Full-page after captures use reduced motion so both complete tie compositions can be reviewed in one image.
