# Texture Generator R4 — unified dialog forms and Material Studio

Private review build based on the R3 Developer package. The public version remains 1.7.1.

## Scope

- Shared form tokens for Properties and dialog inputs, colors, slider accents, numeric fields and compact caption/control alignment. Applied to common form dialogs, the Library asset editors, project settings, snapshots, export, node appearance, Terrain Wizard, Material Studio, Biome Studio, World Studio and Terrain Layout Studio. Task-specific previews, large multiline editors and card layouts keep their dedicated working areas.
- Material Studio: active material layer list on the left, switchable sphere/texture preview in the center, Surface and Assets editing tasks on the right. Material Library is embedded in Assets. The assignment selector exposes albedo/PBR and individual map channels. The selected asset remains visible as an assignment, and explicit clearing, dragging, generated normals, layer add/remove and preset save/load remain available.
- Surface edits retain input focus without rerendering the entire studio; exact numeric input remains supported. Texture scale slider uses the same range as numeric input (0.05–128) with a 0.05 step. Draft Apply/Cancel semantics remain unchanged.
- No changes to the terrain algorithms, project format, release version or runtime dependencies.

## Verification

- Engine quality gate: 189 required tests passed; QuickJS verified, byte-identical rebuild.
- Deployment quality gate: 8 required tests passed.
- Browser quality gate: 23 required tests passed (isolation, permissions, migration).
- Distribution test: passed for User and itch packages.
- Sixteen targeted Chromium smoke cases passed: Material Studio layer workflow, Biome Studio connected workflow and PBR surfaces, Terrain Composer and World Studio compact editors, texture generator and Add Assets disclosure, control geometry/Quick Start, Properties alignment, toolbar/recovery settings, snapshot retention/export, Terrain Wizard, export modes, asset preview sizes, preset/learning, recovery/compare/presentation.
- The expanded Material Studio case additionally verifies saving/reloading a preset, PBR and normal-map assignment, numeric entry, Apply/Cancel and narrow viewport layout.
- Full 50-case editor smoke suite was not rerun. Practical Firefox and user-machine acceptance remain open. No release without Franky's approval.
