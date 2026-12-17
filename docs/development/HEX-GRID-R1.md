# Hex Grid R1 · development preview

Based on HANNES 1.6.0 Stable. This is a private review package, not a new release. Existing release metadata remains unchanged.

## Scope

- One native **Hex Grid Generator** with three shared-resolution outputs: Heightmap, Border Mask, Cell Mask.
- O(1) axial/cube-coordinate sampling per raster vertex. Stable cell elevations depend on axial coordinates and Seed, not output resolution.
- Pointy-top and flat-top orientations; density, seed, height variation and border width.
- Border and interior masks are complementary; a zero-width border is disabled.
- Standard graph evaluation, Native Resample, save/load, normal template resolution and continuous terrain density scaling.
- Two editable Library showcases: Hex Kingdoms (flat cartography, view Channel: Albedo from above) and Hex Highlands (raised raster terrain).
- No new dependencies, no changes to the Godot Toolkit, no independent gameplay tiles or hex mesh exporter.

## Review

1. Extract the complete Developer archive to a separate directory and start HANNES normally.
2. Open Generators and add Hex Grid Generator. Connect each output to a Terrain Output (one at a time) and inspect it.
3. Switch orientations and Seed; adjust cell count and border width. Set Height variation to zero for a level board.
4. Open Hex Kingdoms and Hex Highlands from Library → Templates. Inspect both in the 3D preview, using Channel: Albedo / top view for the map.
5. Save/reopen a project and confirm the three outputs remain available.

## Automated verification

- Engine quality gate: 170/170 named tests, including 9 new Hex Grid cases, plus byte-identical QuickJS rebuild.
- Deployment quality gate: 8/8.
- Distribution test: User and itch staged layouts, module relocation and exact Hex Grid sample comparison.
- Standalone 1024, 2048 and 4096 raster generation: all channels finite and complementary; 4096 outputs require 192 MiB of raw Float32 buffers before graph/preview overhead.
- Browser-based acceptance remains pending: no Chromium executable was available in the execution environment, and browser download was blocked. No public repository or release was changed.
