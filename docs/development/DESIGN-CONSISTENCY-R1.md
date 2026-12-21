# Design Consistency — 1.9.4 RC1

Private acceptance candidate (build 42.1.0.55), based on the published 1.9.3 Developer distribution.

## Design contract

HANNES retains its dark blue-gray editor chrome, sage-green interaction accent and existing control geometry. This is a palette maintenance pass, not a new theme.

The foundation is `styles/foundation/design-tokens.css`, loaded before any consumer stylesheets by both the editor and standalone Performance Monitor. It holds shared semantic surface, border, text, interaction, status and layering tokens. Existing token names remain supported; `--text` now explicitly defines the existing primary foreground, and shared primary accent aliases reference `--accent`.

Use semantic variables for new UI surfaces and controls, especially `--hannes-dialog-bg`, `--hannes-dialog-border`, `--hannes-control-fill`, `--hannes-field-fill`, `--text`, `--muted` and `--accent`. Reserve literal colors for intentional component-specific values. Do not invent a nearly identical neutral color for a new dialog or scrollbar. A new semantic role should be justified rather than adding a token merely to rename a unique hex value.

The initial pass reuses existing shared values and merges nearby ordinary blue-gray colors by role. Near matches were limited to a per-channel difference of at most 10 and Euclidean RGB distance of at most 13, with more conservative handling for gradients, welcome artwork, graph wiring and teaching/companion surfaces. Academy shared controls also use the existing core palette. Semantic graph link colors, node categories, status hues and editor geometry are retained. The companion retains its blue accents; the Academy retains its existing sage/sand editorial palette. Warning notices retain their existing warm border and action color. Terrain/material data, generated textures, illustrations, and vendor files are intentionally outside this work.

## Keyboard focus

The shared ring uses `--hannes-focus-width` (2px) and `--hannes-focus-color` (sage accent); menu, compact control, and welcome offsets are kept appropriate to their original geometry. Academy uses the same width with its editorial sage accent. Focus is distinct from selection, validation and hover styles.

## Layering convention

All existing high explicit CSS stacking values are now named. This avoids changing the relative layer order during a visual maintenance pass. Native modal dialogs remain managed by the browser top layer rather than these values; the existing Escape dispatcher compares actual computed layers.

| Band | Existing rank | Purpose |
| --- | ---: | --- |
| Local component | 0–250 | Nodes/wires, dropdowns, sticky headers, docking guides, resize handles; only meaningful inside their stacking context |
| Floating docks | 300+ | Dynamic panel ordering |
| Dock target | 800 | Workspace target |
| Expanded preview | 1000 | Expanded preview panel |
| Academy | 1100 | Independent reader |
| Toolbar dropdown | 1200 | Toolbar overlay |
| Graph selected hub | 2000 | Graph-local selected parameters |
| Studio | 3000 | Custom Studio overlay |
| Library | 3500 | Library overlay |
| Parameter help | 3900 | Parameter popover |
| Companion help | 8001 | Companion help panel |
| Handbook | 11000 | Independent reader above custom Studio/Library |
| Graph context menus | 11500 / 11501 | Context menu and its subordinate overlay |
| Blocking overlay | 99999 | Startup / export overlay |
| Export zoom | 100001 | Zoomed export preview |
| Notices / companion | 2147483644–2147483646 | Existing notification, companion and mascot animation ranks |
| Graph selection | 2147483647 | Graph-local marquee sentinel |

The extreme existing ranks are deliberately retained for backwards behavior, not a recommended new allocation range. Do not use global numeric values to fix local stacking. Where new layers are needed, choose an appropriate named band and verify overlap, hit testing and Escape order. Generated graph node/wire ranks and floating dock ranks are local algorithms and are not changed.

## Quantitative audit

Counting distinct literal six-digit hex values in `src/**/*.css` and `styles/**/*.css` (including the new foundation):
- 1.9.3: 411 distinct values, 830 literal occurrences.
- 1.9.4 RC1: 282 distinct values, 309 literal occurrences.
- The foundation defines 69 distinct hex colors, plus aliases and focus/layer tokens.

This count is a maintenance metric, not a target for indiscriminately merging colors. Remaining literals include visualization and editorial accents, gradients and UI variants not yet reviewed; further consolidation should be guided by practical visual checks. Three of the most frequently repeated colors (dialog background, dialog border, accent) now have one CSS literal source. Transparent colors and inline SVG/data palettes are not counted.

## Acceptance

- Compare welcome page, Graph, Properties, Settings, Library, Material and Biome Studio, Academy and export dialogs against 1.9.3.
- Keyboard Tab: verify a visible focus ring on inputs, menus and compact actions.
- Open overlapping editors/readers and menus; check Escape and interaction order.
- Check normal and high-resolution preview/workspace behavior; no evaluation or exporter code was modified.
- Run the full fail-closed quality gate and browser smoke before release.

No GitHub branch, release or public demo changes are part of this acceptance package.


## Local verification

- 206 existing Node tests passed with exact name inventory and no failures or skips; the new static design-token regression passed separately (207 Node cases in total).
- 8 named deployment checks passed.
- Distribution test passed for both generated User and itch packages.
- All existing explicit CSS z-index values compare identically with 1.9.3 after token resolution. Structure checks passed; the engine, evaluation modules, vendor files and assets are byte-identical to the released source.
- The new computed-style/focus smoke case is inventoried (68 smoke cases, 306 total required checks). The local Chromium executable was missing, and its installation download was blocked. Browser smoke and browser security/migration checks therefore remain pending, as does a fresh QuickJS rebuild (the shipped runtime and sources are unchanged). Visual acceptance and full CI are required before publishing.

This is a private Developer ZIP, not the public release.

## Stable candidate follow-up

The initial hosted smoke run reached the Academy after passing the preceding focus,
Library override and Material Studio assertions. Its Academy background expectation
incorrectly used the base editorial surface instead of the effective shared window
chrome (also used in 1.9.3). Correct the expectation and separately check the
editorial card surface and sage accent. No application CSS, behavior, or test inventory
changed in this follow-up. The complete CI must pass before publication.
