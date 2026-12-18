# Game Worlds – private review R2: balanced template relief

Base: HANNES 1.8.0 Game Worlds R1. Private review, not a release.

## Scope

All 93 bundled starter templates have been reviewed at their authored defaults. The default complete terrain outputs fit the normalized range [0, 0.5]. Eight already-low templates are unchanged; 85 use a visible, editable existing Remap operation titled Template Height. The limit is a template authoring policy, not an engine-wide restriction. The node can be edited or bypassed, and existing user projects are not migrated.

- Scale the terrain proportionally instead of clipping the peaks. The authored shallow recipes retain a smaller elevation range; signed or extended recipes retain headroom.
- Keep masks, explicit PBR weight maps and other output channels untouched. Remap implicit elevation material stops consistently.
- In placement recipes, scale the input terrain and vertical placement parameters together. The original placement workflows and pad counts are retained. The River Hamlet's slope-based material distribution has a small change in its soft transitions.
- Endless Highlands applies the relief stage after the existing root-only seamless modifier; preserving the unscaled seam calculation retains the original shape. As with other generated terminals, inserting only the raw recipe into a nested group omits this root-only stage.
- Retain all template categories; regenerate the six Game Worlds thumbnails from the actual PBR viewer and refresh all offline Academy wiring descriptions. Older calculated thumbnail illustrations remain unchanged.
- Geometric scale/amplitude and actual walkable slopes in a target game still depend on export dimensions and game-engine settings.

## Verification

- All 93 complete default template graphs evaluated within [0, 0.5] at 256, 512 and 1024 authoring resolution, including the QuickJS script example. A new named regression checks all 93 at 256 by default. To repeat at a different resolution, use e.g. `HANNES_TEMPLATE_RELIEF_RESOLUTION=512 node --test --test-name-pattern="all 93 supplied templates" tests/engine.test.mjs`.
- Engine quality gate: 192 required tests passed, including a byte-identical QuickJS rebuild. The new relief regression was also rerun after final layout refinements.
- Five targeted Chromium smoke tests passed (Game Worlds library and six textured 4×4 GLBs; Game Design workshop; Game Design R2 templates and Academy; settlement layout templates, retested after compact layout correction).
- Distribution staging passed for user and itch (936 expanded itch entries).
- Direct before/after raster comparison of 92 non-script templates at 256 preserves the affine terrain shape; material weights agree within rounding, except the expected River Hamlet soft slope transition change. The corrected seamless template was separately compared and matches exactly.
- All six new Game Worlds were visually inspected in the PBR viewer. Full browser smoke suite, all-template tests above 1024, visual review of all legacy previews, and manual Godot playtesting were not performed. No publication.

