# UX Consistency R1 — review build

Based on HANNES 1.8.0 Stable (42.1.0.50). This is a private review package,
not a new release. No project-format, engine, runtime, GLB or Godot Toolkit
changes are included.

## Changes
- Material and Biome Studio: equal-width Load / Save actions above the
  list; fixed Add / Remove, with a divider; base surface in the Biome inspector.
- Script Editor: aligned scalar fields, slider/value/reset order and independent
  desktop scrolling. Narrow windows stack the columns; source and current
  Library naming semantics remain unchanged.
- Library: same starting geometry for all tabs, retaining manual resizing.
- Multi-mode Export: fixed geometry and footer during mode changes; body scrolls.
- World Studio: exact editable brush radius and blend width, synchronized sliders
  and reset buttons.
- PBR Asset Editor: consistent channel names and display order with Texture
  Generator. Disable Clear for empty channels and Save for invalid assignments.
  Both asset dialogs use the shared framed heading.
- Updated current documentation and existing browser regression cases.

## Verification
- 190 engine tests checked against the required-test inventory.
- 8 deployment tests and 23 browser security/naming tests passed.
- 8 focused browser regression cases passed with the added assertions.
- Distribution test passed for both User and itch packages.
- Chromium visual checks at 1366 × 768 and 1280 × 720.
- Shipped QuickJS runtime, license and rebuild inputs match their recorded SHA-256
  hashes. A byte-identical rebuild was unavailable locally because the required
  npm dependency tarballs were not cached. The normal fail-closed gate is unchanged.

Franky's practical acceptance is required before preparing any release.

## R2 follow-up: fixed layer list actions

The shared legacy studio child rule disabled flex shrinking on the layer list,
pushing the action row outside the clipped sidebar as entries were added.
The list is now the sole shrinking, independently scrollable element; setup,
caption and actions stay fixed. A narrow stacked layout bounds list height.
The selected row is revealed locally after a redraw, without scrolling ancestors.

The new browser regression test reproduced the R1 failure at five material
layers. After the fix, it exercises 20 material layers and all eight biomes at
1280 × 600, narrower stacked layouts at 800 × 600, scrolling and removal.
All four affected studio browser cases passed, as did distribution validation.
The required browser test inventory now contains 52 cases. A full quality gate
was not rerun for this isolated UI correction.

## R3 follow-up: remove biome priority hint

Removed the visible "Lower biomes take priority where regions overlap." hint
and its unused style. The overlap behavior, existing eight-biome limit,
mask ports and all evaluation algorithms are unchanged.
