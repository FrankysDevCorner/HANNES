# HANNES — Technical refinement audit

Historical engineering audit completed on 2026-12-11 for the development baseline of HANNES 1.4.0. This is not an independent certification.

## Findings and disposition

The review topics below are reconstructed from the project discussion of Qwen's review, not a fresh independent review or a verbatim copy of its report.

| Topic | Disposition | Remaining scope |
|---|---|---|
| Automated tests | T10: 57 tests; T11: CI workflow added | Full node execution, worker and browser coverage remain open; hosted CI execution unverified |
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
2. Expand engine coverage across node families and worker paths; verify hosted CI execution after publication.
3. Consolidate CSS by component with computed-style and interaction comparisons.
4. Revisit deferred formatting with semantic checks and review remaining naming candidates individually.

This audit records the engineering baseline, not deployment status.

## T11 follow-up

Added a dependency-free regression workflow for Node.js 22 on GitHub Actions. The original T9 verification counts above are historical. The workflow is not a deployment mechanism and does not configure branch protection.

## T12 follow-up

Added sixteen functional regression tests across generators, transforms, compositing, filters, erosion and vector operations. All 73 tests passed on Node.js 22.16.0. Full node and parameter coverage, materials, worker execution and browser smoke tests remain open. No runtime changes.

## T13 follow-up (pending validation)

Added four initial Chromium smoke cases and a separate CI job using development-only Playwright. All 73 engine tests passed. Browser navigation was blocked by the local environment, so browser assertions and hosted execution remain unverified. Persistence, wiring, exports and visual regression coverage remain open. No runtime changes.

## T14 follow-up

Reformatted all 14 deferred source candidates using whitespace-only edits, with parsed JavaScript leaf-token comparisons before and after each formatting pass. Lines longer than 240 characters in these files decreased from 47 to 14. Remaining long lines are not forced to wrap. All 14 changed JavaScript files passed Node syntax checks and all 73 engine tests passed on Node.js 22.16.0. No new tests or runtime dependencies. Browser equivalence remains unverified.

## T15 follow-up

Replaced 210 numbered import aliases with descriptive node definition/executor names across 19 modules. Reverse substitution reproduces the original source exactly; all changed modules passed Node syntax checks and all 73 engine tests passed on Node.js 22.16.0. Import paths, registration order, exports and adapter precedence remain unchanged. Compatibility adapters are retained; removing them requires separate dependency and behavior validation. Browser validation remains pending. No new tests or dependencies.

## T16 follow-up

Consolidated eleven pairs of adjacent rules with identical declaration blocks across ten CSS files. The expanded selector/declaration sequence (including enclosing media rules) was compared before and after using tinycss2; all ten files matched. Literal `!important` occurrences across `styles/` and `src/` decreased from 223 to 221 (47 CSS files in this snapshot). No declaration priority was weakened. Remaining overrides are retained pending browser/computed-style validation. All 73 engine tests passed on Node.js 22.16.0; these do not establish visual equivalence. No new tests or runtime dependencies. Manual browser acceptance remains pending.

## T17 final development audit — 2026-12-11

This supersedes the historical status counts above, without rewriting the history. The development baseline remains 1.4.0 Stable, build 42.1.0.29; this archive is not a new public release.

| Review topic | Final disposition |
|---|---|
| Release metadata | Canonical runtime metadata and consistency tests; static HTML still maintained explicitly. Changelog contains 1.4.0. |
| Third-party notices | Obsolete release metadata and lockfile claim removed; Playwright is an optional unbundled development tool. |
| Automated engine tests | 73 passed, zero failures or skips on Node 22.16.0. Representative functional coverage, not exhaustive. |
| CI | Engine and Chromium jobs configured; hosted execution not verified. |
| Browser tests | Four smoke cases implemented; previous local navigation blocked. No fresh browser run in T17. |
| Formatting | All 14 deferred candidates addressed in T14; some long lines intentionally retained. |
| Adapter readability | 210 aliases renamed in T15; compatibility adapters retained. |
| CSS | 221 literal `!important` occurrences across 47 own CSS files; partial consolidation. |
| Manual acceptance | Maintainer reported successful T10, T14, T15 and T16 acceptance checks. Not exhaustive browser coverage. |

Fresh T17 verification: all 559 JavaScript files under src/ and tools/ passed Node syntax checks; Python browser-test source parsed successfully; T16 input archive passed ZIP integrity validation. The 73 engine tests were rerun successfully. Node 20 compatibility was not verified. No new tests or runtime changes in T17.

Remaining priorities: validate hosted CI and browser assertions, then expand coverage only for meaningful risks (workers, materials, scripts, persistence, wiring and exports). Defer aggressive CSS or compatibility-adapter removal until justified and supported by behavioral comparisons. No numerical test-count target is set. Public release and documentation screenshots require maintainer approval.

## 1.4.1 release candidate

T17 is the baseline. Target metadata: 1.4.1 Stable, build 42.1.0.30. Hosted CI and browser assertions passed successfully. Historical T17 counts above are retained.

## 1.4.1 hosted CI verification

- Date: 2026-12-11
- Commit: cc03a459383835f6e5b1f1c4f0a7f6c22972f05e
- GitHub Actions run: 48776498795
- Runner: Ubuntu 24.04
- Engine: 73 passed, 0 failed, 0 skipped.
- Chromium: 4 smoke tests passed.
- No test assertions were modified.
- Remaining coverage limitations are unchanged.
