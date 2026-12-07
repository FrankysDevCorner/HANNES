# HANNES — Architecture

Technical reference for the 1.0.1 R3 candidate (not yet released).

## Runtime and startup

HANNES is a browser-based procedural terrain editor built with native JavaScript ES modules, HTML and CSS. Three.js 0.160.0 is bundled locally under `vendor/`. No application build step is required. Serve the repository over HTTP; `start-hannes.bat` starts Python's HTTP server bound to localhost:8000.

`index.html` loads `src/main.js`, which restores UI scale and initializes the welcome screen. Entering the editor mounts workspace panels and editor fragments before dynamically importing `src/start-editor.js`. This order matters because some modules resolve DOM elements during import. The latter initializes the viewer, workspace, editor, diagnostics, Academy and handbook; mascot initialization is optional.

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
  B --> D[Main-thread fallback / script path]
  C --> E[Core graph evaluator]
  D --> E
  E --> F[Node registry and executors]
  F --> E
  E --> G[Typed results and profiling]
  G --> H[Editor previews and diagnostics]
  G --> I[Three.js viewer]
```

This is a conceptual flow, not a complete call graph. `evaluation-worker.js` processes jobs with a worker-local `DiagnosticCache`, returns results, execution order, profiles and cache statistics, and reports errors per job. `dispatch.js` handles worker availability and script-specific dispatch. The vector pilot is experimental and explicitly opted into via `tfVectorPilot=1`; it is not the normal evaluation path. Script execution has a dedicated permission workflow.

The node registry separates declarations from executors and imports category modules. Keep DOM, canvas and Three.js dependencies out of the registry and pure algorithm implementations. Stable node type and port identifiers are important for saved projects. For an example, see `generators/noise/definition.js` and `implementation.js`. Raster and material contracts live in `src/engine/core/contracts/`.

The viewer consumes evaluated results separately from graph editing. `scene.js` creates the WebGL renderer, scene, camera and lighting using the bundled Three.js module. Terrain meshes and PBR sampling are handled by viewer submodules.

## Assets and persistence

`asset-store.js` validates PNG, JPEG and WebP signatures, decodes dimensions, hashes original bytes with SHA-256 and stores blobs in IndexedDB. The historical database name `terraforge-assets` is retained. Collections and assets are separate stores. Library templates and custom entries use localStorage via `library-store.js`. Browser storage is origin-specific; a local installation and hosted demo do not automatically share assets.

`asset-resolver.js` bridges originals to runtime data URLs or pixel representations. Its conversion cache is limited to 32 entries; blobs over 1 MiB bypass that cache (this is not an assignment limit). The pixel conversion path still caps its longest axis at 1024; this is distinct from material texture resolution.

R3 introduces `texture-policy.js`: 4096 pixels per axis and 64 MiB per file. Original PBR texture dimensions are retained. This is not a guarantee that every valid texture fits into every project or export.

`project-assets.js` deduplicates recognized embedded image data into a project-local asset pool using `assetRef` references; runtime values remain data URLs. This is distinct from IndexedDB content-addressed asset IDs. `portable-project.js` collects referenced library assets and PBR children, verifies content and packages them with project JSON and a manifest. Its ZIP reader accepts the stored ZIP dialect, checks directory consistency, allowed paths and CRCs. The portable ZIP limit is 512 MiB; `snapshots.js` defines a project limit of 32,000,000 bytes and a maximum of 20 snapshots. Base64 expansion and decoded image memory remain important constraints. Do not silently relax these safeguards.

## Maintenance boundaries

Preserve serialized identifiers, legacy format markers and storage keys unless an explicit migration is designed and tested. Keep engine, UI and persistence changes separate where practical. The R3 dialog uses scale-aware resizing; reuse established UI behavior rather than introducing independent resize conventions.

## Evidence and scope

Based on static inspection of `HANNES-1.0.1-material-studio-test-r3.zip`, including the named source modules. This is an architectural overview, not an exhaustive dependency audit or runtime certification. No new browser tests were performed. The candidate is not the published 1.0.0 release.
