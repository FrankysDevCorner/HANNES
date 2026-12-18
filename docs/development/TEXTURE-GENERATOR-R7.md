# R7 — consistent named Library saves

Private review build from R6; public version 1.7.1 unchanged.

## Scope

- Material Studio and Biome Studio share the same persistent Setup name, Load setup and Save setup form above their layer lists. Material Studio also displays the name and load control before a first layer exists; Save is disabled until a layer is present. Loading a setup restores its name. Re-rendering a studio retains the current name.
- Script Editor and legacy Script Workshop share a visible name/description form with Browse Scripts and Save to Library. Loading source restores the saved name and description. Source Apply and the script execution permission model are unchanged.
- Parameter presets expose a permanent Name field inside their expanded section, with a direct Save action. Applying/selecting a preset restores its name. Save and Apply remain separate.
- Saving a new Material Setup, Biome Setup, Script or parameter preset with an already used name (case-insensitive within its category) is rejected with inline feedback rather than overwriting or silently creating an ambiguous copy. Choose another name to save a new entry. Editing an existing Library asset remains an intentional edit, not a new entry. Existing imports/records are unchanged.
- Texture Generator, PBR Asset Editor, Collection editor, Custom Node editor, asset metadata editor and Snapshots already present their name on the initial form. Their creation/editing semantics are preserved. No additional name prompt is opened by their save action. Project/file saving, confirmations for destructive actions and script execution consent are unaffected.
- Guide/Academy updated; no new dependencies, terrain algorithm, or project-format changes.

## Verification

- Engine gate: 190 tests passed, with byte-identical QuickJS rebuild.
- Deployment gate: 8 tests passed.
- Distribution validation: User and itch packages passed (843 / 808 files).
- Targeted smoke tests cover Material Studio and Biome Studio name visibility, draft retention, direct save, collision protection and load; Script Editor direct save, collision protection, source/name/description restore; parameter presets and existing library, texture generator, PBR, snapshots, Properties and biome workflows. The initial new script test needed to acknowledge the existing execution-consent prompt; the corrected case passed, including re-run after final CSS cleanup.
- Browser security/naming gate: all 23 required tests passed (isolation, permissions, profile migration).
- 12 distinct targeted editor smoke tests passed. Full 51-case editor smoke suite was not rerun. Practical Firefox/user-machine acceptance remains outstanding. No release or publication.
