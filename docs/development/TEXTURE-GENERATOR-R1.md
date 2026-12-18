# Texture Generator – private R1 review

Base: HANNES 1.7.1 Stable (build 42.1.0.48), with the current contribution guide. This is a private review package only; the stable release metadata is unchanged.

## Scope

Library → Assets → Add Assets → Generate Texture. Four seeded procedural materials, independent texture resolution (256–2048 pixels), single or 3 × 3 tile preview, and Albedo/Normal/Height/Roughness channel selection. Save as a PNG or as a native PBR Set. The generator runs in its own local worker; the existing content-addressed asset store and export paths are reused. PBR images and the set are committed in one IndexedDB transaction. Existing nodes and project formats remain unchanged.

Periodic lattice and feature sampling address both axes. Sample pixel centers, not duplicate endpoints. Normal gradients wrap at image boundaries; the normal convention is OpenGL. The maps are artistic procedural approximations, not measured PBR materials. Visible repetition is possible even with seamless edges. Preview resolution is deliberately restricted to 256 px and may not resolve the finest details of a large output.

## Verification

- Full engine quality gate: 184 named tests, including five new texture generator tests; QuickJS rebuild byte-identical.
- Deployment quality gate: eight offline workflow checks.
- User and itch staged distribution verification: passed, including relocated surface-map byte hashes.
- Chromium targeted smoke at 1280 × 720: open generator, change material and preview controls, save a 512 px PBR Set, export ZIP and verify all four PNG files, save individual 256 px texture, close by Escape; no uncaught browser errors. Buttons fit in the viewport.
- Complete browser/smoke groups and real-game terrain appearance remain for acceptance before a release.

No GitHub changes or public release.
