# HANNES — Architecture

Technical reference for HANNES 1.10.0 Stable.

## Runtime and startup

HANNES is a browser-based procedural terrain editor built with native JavaScript ES modules, HTML and CSS. Three.js 0.160.0 is bundled locally under `vendor/`. No application build step is required. Serve the repository over HTTP; `start-hannes.bat` starts Python's HTTP server bound to localhost:8000.

`index.html` loads `src/main.js`, which restores UI scale and initializes the welcome screen. Entering the editor mounts workspace panels and editor fragments before dynamically importing `src/start-editor.js`. Workspace mounting precedes explicit graph-anchor binding and event registration; these editor operations no longer run during module import. The latter initializes the viewer, workspace, editor, diagnostics, Academy and handbook; mascot initialization is optional.

## Component map

| Path | Responsibility |
|---|---|
| `src/startup/` | Welcome and startup flow |
| `src/editor/app/` | Editor state, initialization, workspace and bindings |
| `src/editor/graph/` | Graph editing, connections, selection, layout and viewport |
| `src/editor/evaluation/` | Evaluation scheduling, dispatch, worker, previews and diagnostics |
| `src/engine/core/` | Graph evaluation, typed results, hashing and contracts |
| `src/engine/nodes/` | Operation registry, node definitions and implementations |
| `src/engine/groups/` | Group expansion |
| `src/engine/resolution/` | Resolution handling and experimental vector pilot |
| `src/engine/script/` | Script graph evaluation |
| `src/viewer/` | Three.js scene, meshes, materials, camera and terrain analysis |
| `src/editor/assets/` | Texture and PBR assets, conversion and validation |
| `src/editor/library/` | Templates, custom nodes and library persistence |
| `src/editor/project/` | Project serialization, history, snapshots and portable projects |
| `src/editor/export/` | Heightmap, material and node/terrain package exports |
| `src/academy/`, `src/mascot/` | Lessons, handbook and mascot |
| `styles/`, `src/**/panel/` | Shared and component-specific UI styling |
| `tools/task-monitor/` | Task Monitor page |

## Evaluation and rendering

```mermaid
flowchart TD
  A[Graph and editor state] --> B[Evaluation scheduler and dispatch]
  B --> C[Evaluation worker]
  B --> D[Main-thread fallback]
  C --> J[Disposable QuickJS worker for approved scripts]
  J --> C
  C --> E[Core graph evaluator]
  D --> E
  E --> F[Node registry and executors]
  F --> E
  E --> G[Typed results and profiling]
  G --> H[Editor previews and diagnostics]
  G --> I[Three.js viewer]
```

This is a conceptual flow, not a complete call graph. `evaluation-worker.js` processes jobs with a worker-local `DiagnosticCache`, returns results, execution order, profiles and cache statistics, and reports errors per job. `dispatch.js` handles worker availability and script-specific dispatch. The vector pilot is experimental and explicitly opted into via `hannesVectorPilot=1`; it is not the normal evaluation path. Preview and node export share a source-specific approval check. In normal previews the graph worker coordinates asynchronous script jobs, spawning a fresh worker and isolated QuickJS instance per call. Only immutable compiled code is shared between calls. Script outputs and their consumers are excluded from persistent graph caching. Unaffected upstream and sibling nodes retain cache eligibility. If the graph worker is unavailable, the fallback still requires the isolated script worker. An interrupted or failed script is never replayed automatically.

The node registry separates declarations from executors and imports category modules. Keep DOM, canvas and Three.js dependencies out of the registry and pure algorithm implementations. Stable node type and port identifiers are important for saved projects. For an example, see `generators/noise/definition.js` and `implementation.js`. Raster and material contracts live in `src/engine/core/contracts/`.

The viewer consumes evaluated results separately from graph editing. `scene.js` creates the WebGL renderer, scene, camera and lighting using the bundled Three.js module. Terrain meshes and PBR sampling are handled by viewer submodules.

## Assets and persistence

`asset-store.js` validates PNG, JPEG and WebP signatures, decodes dimensions, hashes original bytes with SHA-256 and stores blobs in IndexedDB. New profiles use `hannes-assets` when database enumeration is available. Existing `terraforge-assets` stores are reused in place. If both databases exist, HANNES takes precedence. Browsers without enumeration use the original name. Collections and assets are separate stores. Library templates and custom entries use localStorage via `library-store.js`. Browser storage is origin-specific; a local installation and hosted demo do not automatically share assets.

`asset-resolver.js` bridges originals to runtime data URLs or pixel representations. Its conversion cache is limited to 32 entries; blobs over 1 MiB bypass that cache (this is not an assignment limit). The pixel conversion path still caps its longest axis at 1024; this is distinct from material texture resolution.

`texture-policy.js` sets the limits: 4096 pixels per axis and 64 MiB per file. Original PBR texture dimensions are retained. This is not a guarantee that every valid texture fits into every project or export.

`project-assets.js` deduplicates recognized embedded image data into a project-local asset pool using `assetRef` references; runtime values remain data URLs. This is distinct from IndexedDB content-addressed asset IDs. `portable-project.js` collects referenced library assets and PBR children, verifies content and packages them with project JSON and a manifest. Its ZIP reader accepts the stored ZIP dialect, checks directory consistency, allowed paths and CRCs. The portable ZIP limit is 512 MiB; `snapshots.js` defines a project limit of 32,000,000 bytes and a maximum of 20 snapshots. Base64 expansion and decoded image memory remain important constraints. Do not silently relax these safeguards.

## Changing the project

Use `changeProject()` from `src/editor/project/change-project.js` for every new edit to the open graph. It records one undo step, redraws, and recalculates. A change that throws is rolled back and reported in the Graph status; node objects keep their identity, so open inspectors stay valid.

```js
changeProject(() => { node.parameters.layers = next; });                  // validate and recalculate
changeProject(() => { node.title = title; }, { update: "labels", redraw: true }); // names only
```

It returns `false` when the change was rejected. Inside a group it also validates the group. The rollback covers the visible graph; changes to other groups need their own handling.

Biome settings, material layers, material channels, spline curves and node titles use it. Older code calls `commitGroupEdit()` or the `captureHistory()` / `commitHistory()` pair directly and refreshes by hand. Move such a place over when you work on it. Interactive drags still use the pair because they commit once at the end.

Shared JSDoc types for graphs, nodes, ports and groups live in `src/engine/core/types.js`. Start new modules with `// @ts-check`.

## Maintenance boundaries

Preserve serialized identifiers, legacy format markers and storage keys unless an explicit migration is designed and tested. Keep engine, UI and persistence changes separate where practical. The asset dialog uses scale-aware resizing; reuse established UI behavior rather than introducing independent resize conventions.

## Evidence and scope

This architectural overview is not an exhaustive dependency audit or runtime certification.

### Category executor conventions (T5)

Each category `index.js` exports `definitions` and `executors`. Node-specific declarations live in `definition.js`; algorithms may live in a local `implementation.js` or in shared algorithm modules. Do not create forwarding implementation files merely to make directory layouts identical. Historical category adapters are merged once in `shared/category-adapters/executor-map.js`, preserving their original precedence. Category entrypoints select their legacy executors from this map and add local executors as before. The Script Node is intentionally excluded from the synchronous executor map: its separate evaluation path lives in `src/engine/script/`. Preserve node types, ports, parameters and registry order when reorganizing files.

### Explicit editor DOM initialization (T6)

Editor graph anchors are bound by `initializeGraphAnchors()` after workspace fragments mount. All six anchors must exist before any binding is committed. Editor graph/property event registration is explicit and idempotent, coordinated by `startEditor()` before viewer and editor initialization. Keep module imports free of DOM access where practical; standalone browser entry points may retain their startup responsibilities. The editor initialization module can be imported in Node.js without a DOM.


### CSS ownership and cascade (T8)

Shared close-button chrome belongs to `styles/shared/dialogs/dialog-actions.css`, including Material Studio, Script Studio and asset collection controls. Component styles must not reintroduce competing close-button dimensions, padding or glyph sizing. The editor loads the shared stylesheet after component styles.

Keep state overrides (hidden panels, docking geometry, reduced motion and interaction guards) until their competing rules and inline styles have been verified in a browser. Do not remove `!important` solely to meet a numeric target. The legacy dock selectors remain active alongside Dock V2; they are not dead CSS.

## Project format 3

The project root uses `hannes-project` version 3. JSON downloads, ZIP entries and local recovery use the same snapshot codec. The active graph is standalone. A snapshot can refer to an identical value in an earlier state at the same field or node position. Index 0 refers to the active graph. Reading resolves only direct references to literal values. Mutable data is copied before edits. Large image strings can be reused because JavaScript strings are immutable.

Portable import and export collect Library asset IDs from the decoded graph, group definitions and snapshots. Each portable file includes only the assets referenced by that project and their dependencies. Browser recovery uses a separate IndexedDB database per format version. It does not duplicate the Library.

## Distribution

The Windows launcher, editor, bundled vendor files, offline guides, screenshots, licenses and performance monitor ship together. The developer package also includes tests, development documentation and repository configuration. Run the tests from the project root.

## Maintenance notes

- The engine resolves graph dependencies and typed outputs. Editor changes use the project history and group validation path described above. For biome lists, draft slots track the original mask and output numbers until Apply. Slots never enter a saved graph.
- Terrain editing includes the wizard, connected 3D tools, paths, pads, settlements and the hex grid. Use the [user guide](../USER-GUIDE.md) for authoring and [resolution policy](RESOLUTION-POLICY.md) for field sizes.
- Evaluation can cancel superseded work. View-only navigation reuses existing results. The reproducible terrain benchmark is `node docs/development/performance/game-design-r5.mjs`.
- Script execution uses the isolated QuickJS worker and per-script approval. See [deployment guidance](SCRIPT-DEPLOYMENT.md), [QuickJS verification](quickjs/README.md) and the [regression guide](../../tests/README.md).
- World export packages geometry and neutral placement data. Game owns model choices and mission logic. Keep Game outside the Studio distribution. The local launcher exposes its Web runtime when installed.
