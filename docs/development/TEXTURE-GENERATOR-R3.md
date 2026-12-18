# Texture Generator R3 — UI refinement

Private review build based on the R2 Developer package. The public version remains 1.7.1.

- Properties: place contextual help buttons before node titles and parameter captions, with first-line alignment for wrapped labels. Preserve existing help behavior.
- Library / Assets: replace the intermediate Add Assets dialog with an anchored disclosure menu. Import Textures, Assemble PBR Set and Generate Texture open their respective workflows directly. Display import feedback in the Library and refresh its catalog.
- Keep the R2 texture-generation and Biome PBR workflows intact. No new runtime dependencies.

## Verification

- Engine quality gate: 189 required tests passed, including byte-identical QuickJS rebuild verification.
- Deployment quality gate: 8 required tests passed.
- Distribution test: passed for User and itch packages.
- Five targeted Chromium browser tests passed: Add Assets disclosure, properties alignment, properties interaction, workflow keys and preview, and texture generator Library workflow.

Full browser/smoke suites were not rerun for this private refinement. Practical browser acceptance and release authorization remain with Franky.
