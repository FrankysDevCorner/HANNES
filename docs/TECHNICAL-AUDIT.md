# HANNES — Technical refinement audit

Historical engineering audit completed on 2026-12-11 for the development baseline of HANNES 1.4.0. This is not an independent certification.

## Findings and disposition

The review topics below are reconstructed from the project discussion of Qwen's review, not a fresh independent review or a verbatim copy of its report.

| Topic | Disposition | Remaining scope |
|---|---|---|
| Automated tests | T1–T8: 55 passing tests | Full node execution, worker and browser coverage remain open; no CI configuration |
| Source formatting | T2: 106 files reformatted | 14 original candidates were deferred; later edits may have changed them |
| Shared utilities | T3: shared HTML escaping and finite clamping | Other helpers may differ semantically; no exhaustive duplication audit |
| Global error handling | T4: local observer and throttled notice | No automatic recovery or persistent log; browser event delivery not automated |
| Node architecture | T5: shared executor map and conventions | Legacy adapters retained; no forced forwarding modules |
| DOM initialization | T6: explicit graph anchors and listeners | Standalone browser entrypoints remain browser-dependent |
| Native dialogs | T7: editor static regression guard | Interactive browser paths require manual verification |
| CSS | T8: shared close-button ownership | 223 `!important` occurrences across 48 own CSS files; partial consolidation only |
| Legacy naming | T9: reviewed representative references | Preserve compatibility identifiers; no blanket rename |

## Compatibility boundaries

66 files under `src/` contain case-insensitive TerraForge references (text search). Examples include project and material format markers, the IndexedDB database `terraforge-assets`, localStorage keys, template IDs, internal event names and drag-and-drop MIME types. These are not all public branding. Some are internal contracts rather than persisted formats. Changing them requires coordinated producers/consumers or a tested migration. The library export filename prefix in `src/editor/library/dialogs/library-dialog.js` is a candidate for a separate cosmetic change, not a migration requirement. No identifiers were renamed in T9.

## Deferred formatting candidates

The following 14 source files had a line longer than 240 characters in R7 and were byte-identical between R7 and T2. This reconstructs the deferred T2 set; it does not assert that every file is still unchanged in T8.

- `src/editor/assets/asset-store.js`
- `src/editor/assets/dialogs/pbr-asset-dialog.js`
- `src/editor/export/godot/export.js`
- `src/editor/graph/wires.js`
- `src/editor/library/dialogs/library-dialog.js`
- `src/editor/library/starter-templates.js`
- `src/editor/project/project-actions.js`
- `src/editor/properties/biomes/dialogs/biome-editor.js`
- `src/editor/properties/groups/parameter-exposure.js`
- `src/editor/properties/materials/dialogs/studio-dialog.js`
- `src/engine/nodes/shared/adapters/creative.js`
- `src/engine/nodes/shared/adapters/output.js`
- `src/engine/nodes/shared/adapters/transforms.js`
- `src/viewer/materials/terrain-material.js`

## Verification

- Node.js 22.16.0: all 55 tests passed using the documented command.
- `node --check`: all 558 own JavaScript files under `src/` and `tools/` passed.
- T9 is documentation-only; no runtime behavior, dependency, storage schema or UI change.
- Browser smoke testing and full execution of all 118 nodes were not performed in this audit. Maintainer acceptance of earlier increments is not equivalent to exhaustive automated browser coverage.
- CSS cascade and visual equivalence remain unverified by automated browser tests. Prior refinements reported browser environment blockers.

## Follow-up priorities

1. Browser smoke tests for startup, graph editing, dialogs, persistence and exports.
2. Expand engine coverage across node families and worker paths; consider CI separately.
3. Consolidate CSS by component with computed-style and interaction comparisons.
4. Revisit deferred formatting with semantic checks and review remaining naming candidates individually.

This audit records the engineering baseline, not deployment status.
