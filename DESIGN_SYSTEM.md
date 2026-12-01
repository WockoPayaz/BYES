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

`src/concepts/A.tsx` owns one native-scroll sequence across the two sections. Above 820 px with normal motion, a single visible image travels between two reserved positions. For the first 14% of the journey the tie holds its viewport position as the page moves. The letters separate, the copper path draws, and the tie then moves and scales to the About illustration. A masked two-line heading and an extending copper rule mark its arrival. Scrolling back plays the same path in reverse.

Motion values drive transforms and graphic attributes. The component measures the two positions when layout, viewport or motion preference changes. It does no geometry reads or React state updates per scroll frame. The transition adds no scroll spacer. The registration link stays available in the masthead.

At widths up to 820 px, or with reduced motion, each section displays the tie in its own layout. The heading, rules and graph are complete at rest. This also allows the heading and tie to keep their reading order on phones.

## Section conventions

- **Registration** uses a ruled ledger. Large fee figures sit beside smaller currency labels. The dark countdown uses tabular figures. Larger time units transition briefly on change, while seconds remain steady in their column. The timer avoids per-second screen-reader announcements. The guide retains native team-size controls and both price totals.
- **Programme and study** share a spread on desktop and stack in reading order on phones. The ruled programme accommodates real times and activities. A printed navy folio identifies the study collection. Empty collections display publication notices.
- **FAQs** use native disclosure controls with a thin rule, visible keyboard focus and an expanding answer. Browsers without intrinsic-size animation retain native disclosure behavior. Reduced motion removes the transition.
- **Sponsors and committee** share a compact editorial spread. Populate the existing typed collections when approved logos, portraits, names and roles are available. Keep the committee together and crop portraits consistently.
- **Closing invitation** pairs a large stacked headline with a crop of the original tie crossing a cream diagonal. Keep the registration link clear of the image on phones. The footer repeats the wordmark and official Instagram account.

## Browser review

Run `npm run review` against the local site as described in the README. Check forward and reverse scroll, mid-sequence resize, live motion preference changes, keyboard disclosures and the calculator. The [Pass 2.5 review captures](output/playwright/pass-2.5/) include normal-motion hero and sequence frames. Full-page after captures use reduced motion so both complete tie compositions can be reviewed in one image.
