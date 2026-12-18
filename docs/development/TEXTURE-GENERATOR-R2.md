# Texture Generator R2 – private review

Base: private Texture Generator R1, HANNES 1.7.1 Stable metadata remains unchanged. No public release.

## Changes

- Biome Studio's Material Library now allows both individual textures and complete PBR Sets. Both the selected biome and base surface support the six standard material channels. Reuse the Material Studio resolver, including conversion of DirectX normals to the OpenGL convention.
- Assigning another texture or set clears stale maps and their asset provenance; distribution, color and UV scale remain unchanged. The base surface still yields to incoming terrain materials. The small Biome Studio surface preview is albedo-only.
- Normal, roughness, bump, AO and metallic maps are forwarded to evaluated terrain material layers, using the existing viewer/export logic. Embedded maps (including base maps) are deduplicated in the normal project asset pool; project save/load and portable asset provenance are preserved. Projects with biome PBR maps need an updated editor to retain all of those channels.
- The selected-node Properties inspector uses the Texture Generator's aligned label/control layout. Sliders precede their editable numeric values. Reset controls, keyboard interaction, validation and help remain. Full-width image, text and drawing editors retain space; narrow inspectors stack ordinary controls rather than clip them. No node definitions or parameter defaults were changed.

## Validation

- Full engine quality gate: 189 required tests, including 5 new biome PBR tests and a byte-identical QuickJS rebuild.
- Deployment quality gate: 8 required tests.
- User and itch staged distribution checks: passed (841 and 806 files).
- Targeted Chromium smoke: 5 passed. All default node inspectors and relevant conditional controls were checked at 1920, 1366 and 1280 desktop widths; interaction covers slider, checkbox and reset. Existing Biome Studio workflow, generated PBR set assignment to biome and base, project serialization/reopening, asset provenance, replacement by a simple texture and the R1 generator workflow all passed.
- Full browser/smoke quality gate, user Firefox testing, visual material quality on full-size terrain, and release approval remain pending.

