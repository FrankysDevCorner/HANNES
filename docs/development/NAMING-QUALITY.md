# HANNES 1.5.1 · Maintenance & Quality

**Closure note · 13 December 2026 · Stable · Build 42.1.0.35**

The release preparation items from Naming R1 are complete. The engine CI job and Windows launcher now include all seven naming and migration tests and check for both suite files. The launcher propagates the Node exit code. The changelog covers naming, storage migration and the unchanged format 3 boundary. The existing project error points to earlier releases.

The itch.io workflow defaults to v1.5.1. It uses the selected release’s own browser tests except for the exact published 1.5.0 revision, which retains the pinned driver with the scroll fix and original selectors. The former deployment risk and missing CI coverage described below are resolved in the prepared files.

The browser CI job remains manual. CSS consolidation and module lifecycle proposals remain outside this maintenance release. No changes were made to mascot preferences or project compatibility. The following two records are reproduced unchanged and describe their respective 1.5.0 review builds.

---

# HANNES 1.5.0 · Final release readiness

Private acceptance packages, 13 December 2026. Based on HANNES 1.5.0 Naming R1. Version 1.5.0 and build 42.1.0.34 remain unchanged. No release, upload to itch.io, push or remote workflow run was performed.

## Changes since Naming R1

- The existing engine job in `.github/workflows/regression-tests.yml` runs both Node suites on push, pull requests and manual dispatch. The browser job remains manual. The seven naming tests themselves are unchanged.
- `tests/test-engine.bat` checks the working directory, Node availability and both test paths. It returns 1 for setup failures and passes the combined Node process exit code to the caller. The local instructions in `tests/README.md` match the launcher.
- Both launch paths explicitly check that both suites exist. With one valid test file and one missing file, Node 22.16.0 and 24.24.0 returned success in a local probe. Explicit checks prevent false passes.
- `docs/CHANGELOG.md` documents the naming changes, local data migration and format 3 boundary. The project validation error now explains how to open older files and gives the [previous releases address](https://github.com/FrankysDevCorner/HANNES/releases) as plain text in the existing status area. No new dialog or conversion path was added.
- The itch.io workflow now pins the synchronized pre-rename smoke driver at `5992cb76444d232a34118046d22fd9381c00ed94` exclusively for published commit `4b01f867156fa539b93f70eabee13963d63f36f9`. That driver includes the inspector scroll fix and uses the original selectors. Other builds use their own checked-out tests with their matching selectors. Runtime and distribution files continue to come from the selected release. The upload condition is unchanged.

## Local verification

| Check | Result |
| --- | --- |
| Engine regression suite | 90 / 90 passed |
| Naming and migration suite | 7 / 7 passed |
| Existing Chromium smoke suite | 17 / 17 passed |
| Browser upgrade checks | 2 / 2 passed with fresh and existing profiles |
| CI failure probes | Missing engine file, missing naming file, failing engine test and failing naming test each returned 1 |
| Published itch.io staging | 979 expanded entries, 745 ZIP entries, archive verified |
| Candidate itch.io staging | 980 expanded entries, 746 ZIP entries, archive verified |
| Staged application checks | Startup and asset preview sizes passed on both distributions using their corresponding drivers |
| Old-file guidance | A format 2 JSON file was rejected in the staged candidate. The complete guidance and release address fit in the status area at 1600 × 1000. The empty graph remained empty. |

The staged application checks are additional checks and are not counted as new regression tests. Both packaging runs used the workflow shell steps locally. No upload step ran.

The engine job was run locally with CI enabled under Node 22.16.0. The launcher's combined command also passed under Node 24.24.0. The Windows batch control flow was reviewed statically on Linux. No native Windows command interpreter or hosted GitHub runner was used.

Browser checks used Playwright 1.62.0 with headless Chromium 133.0.6943.0 and SwiftShader. The smoke harness used separate processes, a loopback HTTP/1.1 server, DNS filtering in place of request interception, a device scale factor of 0.25 and longer waits. CSS viewport sizes, test steps and assertions were retained. The individual runs took about 676 seconds in total on this system. This exceeds the manual browser job’s ten-minute limit here. Its configuration was left unchanged. These results do not establish native GPU performance or hosted CI duration.

## Package comparison

The user ZIP keeps the 786-file Naming R1 inventory. The only changed file in that ZIP is `src/editor/project/project.js`, containing the revised message. The 799-file developer ZIP adds the corrected itch.io workflow to the R1 inventory. The current review precedes the historical R1 findings in `docs/development/NAMING-QUALITY.md`. Its deployment and CI notes supersede the corresponding R1 recommendations.

Both packages were checked against their R1 counterparts for changed paths, matching runtime files, local document references, duplicate ZIP paths and CRC errors. All 52 CSS files and `src/mascot/preferences.js` match R1 byte for byte.

## Repeat from the developer directory

With Node, Playwright and Chromium installed, run

```sh
node --test tests/engine.test.mjs tests/naming.test.mjs
python tests/browser_smoke.py
python tests/naming_browser.py
```

On Windows, `tests\test-engine.bat` runs both Node suites. The existing browser instructions are in `tests/README.md`.

---

# HANNES 1.5.0 · Naming and quality review R1

Private review build, 13 December 2026. Based on FrankysDevCorner/HANNES at `5992cb76444d232a34118046d22fd9381c00ed94`. Version 1.5.0 and build 42.1.0.34 stay unchanged. No deployment, release, version bump or workflow change. This review follows the issues raised in the project brief. It is not a new independent assessment by Qwen.

## What changed

- Renamed historical DOM IDs, classes, variables, component selectors, animation names where applicable, internal events, drag types, shader identifiers, cache identifiers and the optional vector pilot flag. Update any external integrations to use the new names. The pilot URL parameter is `hannesVectorPilot=1`. The workspace reset event is `hannes:reset-workspace`.
- Updated all 74 starter thumbnail names and references in the editor, wizard, Academy, offline guide and package README. The start page manifest points to the new starter IDs. Existing user-supplied names, scripts and arbitrary strings are never bulk-replaced.
- Both the standalone mascot SVG and the runtime inline SVG use a single bold H. Its horizontal anchor is the badge midpoint at 71.5, with a baseline at 40.5 and font size 11. The badge, colors, character geometry, interactions and animation behavior are unchanged.
- New non-project exports use HANNES names. The node library, script, material preset and export manifest readers still recognize their prior version-1 markers. Imported library records use the current marker in memory. Project readers remain limited to `hannes-project` version 3. No legacy project loader or conversion was added.
- The two archives follow the respective 1.5.0 distribution inventories. The developer package includes the synchronized browser tests from the source baseline, new upgrade tests and this report. Historical repository audit notes, old showcase files and unrelated identifiers such as glTF and UTF-8 were left alone.

## Local data

The explicit startup call in `src/main.js` runs before UI scaling. The allowlist in `src/shared/storage-migration.js` covers 21 fixed keys plus panel tabs by dock ID. It includes Academy progress, workspace and window geometry, favorites, libraries, UI scale, resolution, cache budget, benchmark history, monitor visibility and mascot preferences. It never interprets saved project contents.

Existing HANNES values win, including the empty string. A missing target receives the exact original string. The old key is removed only after verifying the copy. A failed write leaves the original accessible through a read-only fallback. Migration can run repeatedly. Storage permissions and browser origin still apply. Use a disposable profile for review if you need to keep using the unmodified build, which only reads the old keys. A different host, port or protocol will not see the original profile data.

An existing IndexedDB asset store stays in place to avoid duplicating texture blobs or exhausting quota. Clean profiles use `hannes-assets` when enumeration is supported. If both stores exist, HANNES takes priority and the other store is left intact. If enumeration is unavailable, the original physical name is used. There is no automatic merging of separate databases.

## Findings awaiting approval

### 1. Dock layout and CSS

PostCSS parsed the 51 stylesheets linked from index.html in document order. They contain 6,199 declarations including 224 marked `!important`. The separate Task Monitor sheet adds 82 declarations and zero priority flags. Inline styles and third-party code are outside this count.

| Sheet | Declarations | Important |
| --- | ---: | ---: |
| workspace/dock-ui.css | 102 | 23 |
| workspace/dock-v2.css | 193 | 26 |
| shared/dialogs/dialog-actions.css | 347 | 37 |
| viewer/panel/expanded-preview.css | 103 | 34 |

Across the main sheets, 60 declarations repeat the previous value and priority for the same literal selector, enclosing at-rules and property. Another 148 repeat that key with a different value or priority. These are review candidates, not a deletion count. For example, mascot.css repeats the hidden panel display rule on lines 2 and 29. The inspector and workspace grid both set the map width, aspect ratio and object fit. The vertical dock hit area changes from 8 to 14 pixels in dock-ui.css lines 56 and 62.

The two dock sheets have zero identical selector/property keys across files, yet compete at runtime. In workspace.js line 10 both classes are applied to the same main element. The grid declaration in dock-ui.css lines 2–8 has higher specificity than the later block declaration in dock-v2.css line 6. The panel positioning rules in dock-ui.css lines 9–22 and dock-v2.css lines 8–14 also compete. Chromium at 1600 × 1000 and 90% UI scale reported a grid container and an absolutely positioned Properties panel with hidden overflow. This confirms a mixed cascade. It does not establish a visible defect.

**Proposed follow-up** — Define which rules own container layout, panel geometry and resize handles. Compare computed geometry for docked, stacked, floating, hidden, maximized and restored panels at all three UI scales before removing overrides. Keep the drop targets and resize hit areas. No layout or priority changes were made here.

### 2. Module initialization

Static inspection with Acorn covered top-level calls, assignments and construction in 568 JavaScript modules. A separate sequential Node import probe with a shared module cache loaded 560 without a DOM. Eight required a browser or worker environment.

- Four worker entry points install `self.onmessage` for evaluation, benchmark, node export and script heightmaps. The app entry and global error bootstrap also require browser globals by design.
- Task Monitor initializes its own page, registers handlers and starts an interval. Its imported benchmark-panel.js reads history immediately and registers a pagehide listener unconditionally. This explains the two remaining failed imports. Reusing the benchmark renderer elsewhere would also install this listener.
- The personality and voice singletons read preferences during import. They tolerate unavailable storage, but can cache an early value. The new migration helper performs no writes on import.

**Proposed follow-up** — Move benchmark setup and cleanup behind the monitor lifecycle. Consider deferring singleton reads only if isolated import tests show stale state. The probe does not prove that every transitive browser interaction is free of side effects.

### 3. Pull request checks and deployment

The regression workflow runs the engine suite on push, pull requests and manual dispatch. The Chromium job is manual only, with a ten-minute timeout. The new naming tests are available locally and have not been added to CI.

**Proposed follow-up** — Add the naming tests to the Node job and evaluate a short read-only PR check for startup, migration, node insertion, Academy, asset preview sizing and save/reload. Keep the full Chromium run manual until runner timings are measured. Avoid deployment credentials and release actions in PR jobs.

**Before merging into a deployment branch** — The repository's itch.io workflow for the published revision `4b01f867156fa539b93f70eabee13963d63f36f9` takes the smoke driver from the workflow revision. The renamed selectors would not match that older application. Pin its known working driver separately or pair each build with its matching tests. This is a deployment integration risk, not a request to restore old project formats. No workflow was edited or triggered.

## Verification

| Check | Result | Scope |
| --- | --- | --- |
| Existing Node tests | 90 / 90 passed | Engine, UI boundaries, file formats, documentation and export |
| Added Node tests | 7 / 7 passed | All migrated key families, precedence, quota, denied storage, version rejection, library formats, thumbnails and both helmet labels |
| Existing Chromium smoke tests | 17 / 17 passed | Run in batches with a local test harness |
| New Chromium upgrade tests | 2 / 2 passed | Fresh database, retained asset blob, reload, lesson ID, completion count, 90% scale, 512 resolution, mascot preference and runtime H |
| Archive integrity | Passed | 786 user files and 798 developer files, unique names, CRC, local references and JS imports checked |

Node v24.24.0, Python Playwright 1.62.0, Chromium 133.0.6943.0 with SwiftShader. The baseline regression workflow uses Node 22. No remote CI, native GPU, Firefox or Safari run was performed.

The smoke driver retained its test bodies, assertions and CSS viewport sizes. Temporary execution adjustments used HTTP/1.1 on loopback, DNS filtering for external hosts instead of per-request interception, lower device scale factors (0.25 or 0.5), longer waits, and separate processes for slow cases. The original shared run was interrupted during the preset scenario. A short recovery run exceeded a process time budget. Both scenarios passed in isolated runs with more time (309 seconds for recovery, 323 seconds for presets). The first seven cases and both upgrade tests were repeated successfully from the unpacked developer archive. No performance claim follows from these runs. Use the standard commands first on a development machine.

The smoke scenarios cover asset preview sizes, compact layout, control geometry and Quick Start preferences, node insertion, learning windows, Library, palette search, presets and lessons, property alignment and interactions, Quick Start, recent nodes and illustrations, recovery and presentation, snapshot retention and export, startup, toolbar and recovery settings, and keyboard and preview workflows.

All 52 CSS files in both archives match their original 1.5.0 contents after substituting only the historical prefix. Raster assets and bundled vendor files compare byte-for-byte. The two mascot sources differ only in badge lettering, font size and baseline. All original distribution paths are present after applying the thumbnail name mapping. Shared application files match across both packages. The only extra user file is the migration module. The developer package adds the module, two test files and this review.

### Repeat locally

From the unpacked developer directory, with Node and Playwright installed, run

```sh
node --test tests/engine.test.mjs tests/naming.test.mjs
python tests/browser_smoke.py
python tests/naming_browser.py
```

For manual review, run the original build on a disposable local origin, set the scale and resolution, mark an Academy lesson complete and add a texture. Close the tab. Serve the review build at the same origin in the same profile. Check the saved preferences and texture, reopen the Academy and reload twice. Inspect the mascot badge and compare docked and floating panels. Avoid using the review build for publishing or replacing the public ZIPs.
