# Texture Generator R6 — fixed setup controls, collections and six-channel PBR

Private review build from R5, public version 1.7.1 unchanged.

## Scope

- Material Studio: fixed, separated Load setup / Save setup actions above Material Layers, independent of list length. Setup selection shows only Material Setups.
- Biome Studio: matching fixed buttons. Named Biome Setups persist the draft biomes, their distribution settings, base surface and transition softness in the local Library. Load restores a draft; Apply still commits it to the node. External graph connections are not stored in a setup. Material and Biome Setups remain separate, as their evaluation models differ. Connect a material-layer terrain to the Biome Designer to preserve its incoming material layers in uncovered regions.
- Library: searchable Collections view; create, edit membership, open and delete named collections of textures and PBR Sets. Both studios can browse the same containers. Existing collection IDs and membership are preserved. Collections use existing references, not copied images; deleting one does not remove its assets. The original tags/categories remain usable. Biome Setups are displayed in the main Library; local-only for this iteration (no new interchange format).
- Texture Generator: six-channel PBR output, including uniform Metallic (default dielectric/zero for the four natural materials) and adjustable Ambient Occlusion. AO uses a periodic local horizon approximation from the height field, not physically traced illumination. Both controls participate in reset, undo, and preview. Existing generated channels remain unchanged for identical prior settings. No new metal-material preset.
- Updated user guide and Academy. No dependency or project-format changes.

## Verification

- Engine gate: 190 required tests passed, including byte-identical QuickJS rebuild and new six-channel tests.
- Deployment gate: 8 required tests passed.
- Five targeted Chromium cases passed: generator including multiple saves, six-map export and mixed collection creation/search/deletion; Material Studio layer workflow including collections and fixed setup position; Biome Studio PBR, setup save/reload and connected workflow; Library direct asset actions. Final strengthened biome restore check also passed.
- User and itch distribution validation passed.
- A standalone 2048 × 2048 Rock field generated six maps in approximately 5.3 seconds on the test machine (engine only, not PNG encoding, browser or disk/storage performance).
- Full browser/smoke gates and practical user acceptance remain open. No publication.
