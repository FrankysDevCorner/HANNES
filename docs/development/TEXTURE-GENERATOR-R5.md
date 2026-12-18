# Texture Generator R5 — workflow refinement

Private review build based on R4. Public version and project format unchanged.

## Changes

- Material Studio: Load and Save Setup below Material Layers. Surface assignment uses the Biome-style thumbnail, name and remove action. The default Texture / PBR Set assignment replaces the complete surface; individual map targets are still available.
- Both studios: remove the collection selector from the material asset picker, preserving search and relevant asset-type filtering. Texture collections themselves are unaffected.
- Library: visible Import Textures, Assemble PBR Set and Generate Texture actions instead of a disclosure menu. Saving a generated asset refreshes the Library and leaves the generator and its settings open. Identical repeat saves within the same generator session are guarded against.
- Generator: Properties-style controls, exact numeric input, reset buttons and local undo (up to 50 committed settings changes). Undo does not delete assets saved to the Library.
- Updated user guide and Academy instructions. No new dependencies or terrain algorithm changes.

## Verification

- Engine quality gate: 189 required tests passed, including byte-identical QuickJS rebuild.
- Deployment quality gate: 8 required tests passed.
- Targeted Chromium smoke: 5 cases passed (Library direct actions; generator; Material Studio layer workflow; Biome Studio PBR surfaces and connected workflow). Generator and Library cases repeated after the final layout fix. Tests cover multiple successive saves, undo/reset, numeric fields, assignment/clear, setup save/load and narrow-viewport layout.
- User and itch distribution validation passed.
- Full browser and smoke gates were not rerun. Practical acceptance remains open. No publication or release.
