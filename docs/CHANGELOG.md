# Changelog

All notable user-facing changes to HANNES are documented here.

## [1.10.1] — Stable · Build 42.1.0.58

### Play World

- The Play World label remains visible on narrow panels. When an output is missing or disconnected, the guide offers a next step and lets you switch to a playable output.
- Automatic starts can face a clearer part of the landscape. Explicit Player Spawn directions and existing saved headings are preserved.
- [HANNES Game 0.88.0](https://github.com/FrankysDevCorner/HANNES-Game/releases) includes six original low-poly packs, matching example worlds and in-game model previews. Install Game separately to play locally.

### Asset Library

- Keep existing texture and PBR thumbnails in place while the browser decodes them.

## [1.10.0] — Stable · Build 42.1.0.57

### Playable Worlds

Optional integration with [HANNES Game 0.60.0](https://github.com/FrankysDevCorner/HANNES-Game). The Studio-only editor remains independently usable. Game is installed locally and is an early public preview.

| Preview | Main changes |
| --- | --- |
| R26 | Biome deletion preserves mask connections, outputs and surviving group ports. Biome Studio previews use the same mapping. |
| R25 and maintenance | Play World explains missing outputs. Narrow docks keep the final tool visible. Inspector changes share an undo and rollback path. |
| R22–R24 | Project height, automatic texture sizing and correct material masks for chunk textures. |
| R18–R21 | Editable Game Worlds, safe return to Studio, world-specific file names and per-chunk textures. |
| R1–R17 | Local terrain transfer, browser play, water, vegetation zones, spawn placement, neutral anchors and building pads. |

For setup and file formats see [Starting Play World](USER-GUIDE.md#starting-play-world). Earlier development records are summarized in the releases below.

## [1.9.4] — Stable · Build 42.1.0.56

**Design Consistency**

- Centralize shared editor colors and consolidate nearby neutral surface, border and text colors without redesigning the application.
- Use a shared two-pixel keyboard focus ring in the editor and welcome screen; retain the Academy's editorial accent.
- Name existing window stacking bands without changing their order. Native dialogs and dynamic graph-local ranks remain independent.
- Preserve graph semantics, companion identity, warning and error colors, terrain assets and visualization palettes.

Maintenance release only. Project format 3, 126 node types, 93 templates, terrain algorithms, material generation, export formats, runtime dependencies and the separate Godot Toolkit are unchanged. Existing 1.9.3 projects remain compatible.

## [1.9.3] — Stable · Build 42.1.0.54

**Performance & Responsiveness**

- Preserve the current terrain when navigating node groups or opening and closing inline previews. Reuse recently visited group previews and calculate only missing visible views.
- Before/After comparison no longer schedules work while hidden; valid comparison images can be reused when reopening the panel.
- Show the active calculation and uncached node in the Graph header. View changes during a main calculation no longer restart it.
- Optional **Cancel outdated calculations (experimental)** under Settings → App → Performance, off by default. Reuse completed valid node results and skip remaining obsolete work between nodes or jobs; an individual synchronous operation remains atomic.
- Extend fail-closed regression coverage for worker scheduling, cache reuse, progress and view navigation.

Project format 3, 126 node types, 93 templates, terrain algorithms, export formats, runtime dependencies and the separate Godot Toolkit are unchanged. Existing 1.9.2 projects remain compatible. High-resolution or uncached operations may still take time.

## [1.9.2] — Stable · Build 42.1.0.53

**UI Maintenance**

- Keep graph feedback in the Graph header, with visible calculation and export activity, ready and error states, and full messages available on hover.
- Keep the Graph float/dock and expand controls together at the right edge of the header.
- Reserve space for Script Editor scrollbars so controls remain accessible, and align its Resolution slider and editable number with the Properties panel.
- Cover the status transitions, header control order and Script Editor layout in the existing browser regression tests.

Maintenance release only. Project format 3, 126 node types, 93 templates, terrain algorithms, export formats, runtime dependencies and the separate Godot Toolkit are unchanged. Existing 1.9.1 projects remain compatible.

## [1.9.1] — Stable · Build 42.1.0.52

**UX & Reliability**

- Protect unsaved project changes and unapplied drafts when replacing projects or closing editors. Cancel leaves the workspace, draft and undo history intact. Browser unload warnings are subject to browser support.
- More predictable keyboard shortcuts and window focus: Ctrl/Cmd+S commits the focused parameter before saving; Escape closes the visually topmost window. Native dialog and rapid Cancel/Escape handling preserve drafts and avoid duplicate or missed confirmations.
- The Library starts a new search across categories and retains filters deliberately selected during the search. Feedback appears in the active dialog; transient context menus no longer cover blocking windows.
- Consistent dialog actions, group naming, graph focus and layout reset behavior. Updated Academy and user-guide terminology, and expanded regression coverage.

Maintenance release only. Project format 3, 126 node types, 93 templates, terrain algorithms, export formats, runtime dependencies and the separate Godot Toolkit are unchanged. Existing 1.9.0 projects remain compatible.

## [1.9.0] — Stable · Build 42.1.0.51

**Game Worlds**

- Six textured, editable Game Worlds templates, with two examples per learning level. The new category comes first in the Library; existing templates and categories remain available (93 templates in total).
- Balanced normalized height ranges for supplied templates (0–0.5 at the tested defaults). Editable Remap stages preserve the overall terrain shape instead of clipping peaks; existing projects are unchanged. Actual terrain dimensions and walkable slopes still depend on export and engine settings.
- Improved Game Worlds texture scales; Texture Variation in Biome Studio and optional terrain-space Macro Variation in both studios reduce visible repetitions. Both settings default to zero in existing projects. The new templates use both effects, including in baked GLB materials. More varied texture sampling can make high-resolution bakes slower; GLB exports do not include a live variation shader.
- More consistent studio and dialog layouts: fixed Load/Save and Add/Remove controls, independently scrollable layer lists, aligned Script Editor controls, clearer PBR channel names, consistent Library and Export geometry, exact World Studio brush values and removal of the redundant biome priority hint.
- Updated Academy wiring, template previews, documentation and regression coverage.

Project format 3, 126 node types, export formats and the standalone Godot Toolkit are unchanged. Existing 1.8.0 projects remain compatible; use 1.9.0 or a later compatible version to retain the new variation settings. No new runtime dependencies.

## [1.8.0] — Stable · Build 42.1.0.50

**Texture & Material Studio**

- Generate repeatable seamless Sand, Grass, Rock and Snow textures locally, from 256 to 2048 pixels per side. Preview a single tile or a 3 × 3 repeat, edit numeric settings, reset controls and undo generator settings. Save an image or a six-channel PBR Set: Albedo, Normal, Height, Roughness, Metallic and Ambient Occlusion.
- Material Studio and Biome Studio share a clearer surface assignment, material browsing and setup workflow. New setups begin with Sand, Grass, Rock and Snow; saved projects and templates keep their existing layers. Biome Studio supports all PBR channels for individual biomes and the base surface, while preserving incoming materials in uncovered areas.
- Create named Library collections of textures and PBR Sets, browse collections in either studio, and import or generate assets directly. Edit/Rename and guarded Delete are available in the main Library. Confirm before overwriting a named PBR Set, Material Setup or Biome Setup; individual texture files remain content-addressed.
- Unified compact Properties and dialog form controls, with aligned labels, help buttons before captions and consistent named-save forms. Resizable Material Studio lists and a compact Academy lesson picker support mouse and keyboard navigation.

Project format 3, 126 registered node types and existing terrain/export algorithms are unchanged. Existing 1.7.1 projects remain compatible. Projects with the expanded Biome PBR channels require 1.8.0 or a later compatible version to retain those channels. Biome Setups are local Library entries; Material and Biome setups are separate because their evaluation models differ. The standalone Godot Toolkit is unchanged.

## [1.7.1] — Stable · Build 42.1.0.48

**Maintenance & Quality**

- Simplified five engine adapters and removed duplicate node declarations, unused imports and inactive editor code.
- Fixed the regression and distribution runners on Node.js 24 and updated the test inventory documentation.

The 126 registered node types, project format 3, browser storage keys and export formats are unchanged. Projects saved with 1.7.0 remain compatible.

## [1.7.0] — Stable · Build 42.1.0.47

**Hex Grid & Settlement Layout**

- Native Hex Grid Generator with seeded hexagonal elevations, configurable orientation and complementary border and cell masks. Two editable starter templates: Hex Kingdoms and Hex Highlands.
- Native Settlement Layout with seeded Organic and Regular plans, adjustable size, density, footprint size and road width, plus optional area and exclusion masks. Four independent-use mask outputs identify building footprints, roads, plaza and the settlement envelope. All share the selected mask grid. No terrain alteration, automatic slope filtering, game meshes or navigation is added.
- Three compact Game Design templates with material previews: Village Layout Basics, Coastal Village Layout and Village with Protected Grove.
- Optimized the existing Hexagonal Cells Script Node example without changing its calculated output or relaxing script isolation or time budgets. Saved scripts are not silently replaced.
- Fixed 3D View contextual toolbar clipping when its horizontal scrollbar appears.
- Updated the User Guide and regression coverage.

Project format 3 is unchanged. Projects using the new native nodes require 1.7.0 or a later compatible version. The separate Godot Toolkit is unchanged.

## [1.6.0] — Stable · Build 42.1.0.46

**Terrain Wizard & Game Design**

- Quick Start puts the Terrain Wizard first, removes the redundant Academy shortcut, and exposes the app-wide visibility preference under HANNES Settings → App.
- Redesigned optional Terrain Wizard: choose a landscape, customize seed/feature size/relief/resolution/style with a calculated draft, then review and create an editable graph. Empty project and existing templates remain available. Wizard settings do not affect the current project until creation is confirmed.

- Added Academy workshop “Protected Areas, Crossings and Settlements” in the editor and offline guide.
- Godot GLB export: optional 16 × 16 chunk layout (256 meshes), maintaining the 1024 × 1024 geometry cap and existing default.
- Added three editable Game Design starter templates: Protected Area, River Crossing and Meadow Settlement.
- Settlement defaults to a 30° slope limit and reports the measured site count with a useful warning in Properties. New editor sessions start with the node categories collapsed.

- Exclusion Zone: editable polygon, complementary exclusion and allowed-area masks.
- Bridge Anchors: paired aligned landing pads, shared or independent elevation. The span between endpoints is left unchanged.
- Settlement: deterministic, seed-based distribution of separate level building sites in an editable area, with spacing and slope limits.
- All three use the existing 3D placement workflow without requiring a Terrain Output. Masks can have independent resolution. No runtime game assets or external dependencies are added.

Project format 3 is unchanged. Existing projects remain supported; projects using these three new nodes require 1.6.0 or a later compatible version.

## [1.5.6] — Stable · Build 42.1.0.40

**Transparent terrain resolution**

- Generators set their own native raster resolution. Processing nodes inherit their input grid; equivalent inputs use the larger sample count, with deterministic first-input ties.
- Auxiliary masks, vector fields and material distributions are aligned only where a calculation needs it. Their original grids and other graph branches are not changed.
- Hybrid generators may use the connected resolution or explicitly choose a custom grid. Mask Painter, Road / Path, River Path and Building Pad can produce independent mask sizes.
- Terrain Output nodes can retain the incoming grid or explicitly resample the final terrain to a chosen width, preserving aspect ratio. Independent PBR texture maps retain their own sizes, including during PBR Merge.
- Subtle per-port readouts show the evaluated incoming and outgoing dimensions; the active output also shows its final raster size. Mixed PBR map sizes are explained on hover. Unevaluated ports remain blank. No extra terrain evaluation is performed.
- Composer, World, Seamless Terrain, spherical maps and explicit Resample retain their specialized size controls.

**Compatibility** — Project format 3 is unchanged. Existing settings remain valid; connections with differing raster sizes can now be evaluated where appropriate. Existing mixed-size PBR merges preserve source texture detail. The Godot Toolkit remains independent and unchanged.

## [1.5.5] — Stable · Build 42.1.0.39

**Godot Export & Workflow Update**

### Godot GLB export

- Choose a single mesh (default) or a 2 × 2, 4 × 4 or 8 × 8 grid of independently culled, LOD-ready terrain chunks in one GLB. Global normals, UVs and shared embedded materials are preserved, with optional static collision per mesh.
- Chunking can improve runtime rendering performance when parts of a terrain are not visible or need less detail. Results depend on terrain, camera, Godot import and hardware. More chunks can increase draw calls when everything is visible. This is not streaming or collision simplification.

### Editor workflows

- One **Export** context-menu entry with a context-aware export-type selector, including terrain maps, heightmap and color, Godot GLB, all outputs and material presets as appropriate.
- Compact, responsive Terrain Layout Studio and World Studio layouts keep the active canvas and editing controls together.
- Biome Studio now separates Distribution and Material tasks around a persistent connected-terrain preview. Base Surface has its own assignment target; guidance shows missing inputs and masks.
- Road / Path, River Path and Building Pad can be edited in 3D without wiring their Terrain output; the required heightmap input remains necessary. Spline, Field Painter and Mask Painter can also use local editing previews independent of the project's Terrain Output. Temporary previews never replace the project graph or export result.

**Compatibility** — Project format 3 is unchanged. Existing projects and the default single-mesh export remain supported. HANNES Terrain Toolkit for Godot remains an independent addon; no addon update is required for this release.

## [1.5.4] — Stable · Build 42.1.0.38

**Rivers, slopes and connected 3D tools**

- **River Path** carves a channel from source to mouth. Place points in 3D View, adjust the bed, banks and total drop, and use the river mask for materials. The grade follows the length of the path through bends. Low ground can limit the drop. This tool shapes terrain without simulating water.
- **Slope Mask** now offers Degrees alongside Relative. Enter terrain width, length and vertical range to select slopes at game scale. Existing projects keep their relative thresholds.
- **3D View** shows the editing tools on the selected branch, including tools inside node groups. Numbered icons distinguish repeated tools. Hover to identify the node and group instance. Shared definitions still affect all their instances.
- **Academy and Library** include River Bends and Gentle Ground, with two editable templates. In Gentle Ground, choose **Material → Channel: Albedo** to see white areas at or below 15°.

**Compatibility** — Project format 3 is unchanged. Keep a separate copy before using the new tools. Earlier builds cannot evaluate River Path or interpret degree-based slope settings. Open pre-format-3 files with their original builds.

## [1.5.3] — Stable · Build 42.1.0.37

**Game Design Update** — Project format 3 is unchanged.

### Game Design

- Shape roads and paths directly in the 3D terrain with editable control points, width and transitions. Use the optional mask for material placement.
- Place and rotate Building Pads to prepare level building sites, with configurable height and transitions and a separate mask output.
- Find Road / Path, Building Pad and Sculpt Layer in the Game Design category.
- Crater Stamp is under Modifiers; map generators are under Materials and Color Region Extractor is under Masks.
- Explore the Game Design templates and the Roads and Building Sites Academy lesson.

### User Interface

- Improved landing page logo and wordmark alignment.

### Build and verification

- Expanded CI regression and distribution checks.
- Added smoke checks against the packaged itch.io build.
- Separate local-user and compact HTML5 packages exclude development-only files.
- Optimized HTML5 packaging reduces extracted entries.

## [1.5.2] — Stable · Build 42.1.0.36

**Security & Performance** — Project format 3 is unchanged. Projects from 1.5.0 and 1.5.1 open directly. For earlier formats, use the [release that saved the project](https://github.com/FrankysDevCorner/HANNES/releases).

### Script Nodes

- Each run uses a fresh QuickJS environment in a worker. Scripts cannot use browser APIs to request network resources or read browser storage. Script Nodes require WebAssembly. Scripts that relied on browser APIs need updating.
- Preview and node export share approvals for the same node and source within the open project. New nodes and previously unapproved code require review. Without secure hashing, approval lasts for one run.
- Graph workers reuse eligible upstream results and recompute scripts and their dependent nodes. The default time budget per script scales from two seconds through 1024 × 1024 to eight seconds at 2048 × 2048 and above.

### Build and verification

- The build checks the bundled QuickJS runtime against pinned dependencies and SHA-256 digests. The itch.io workflow verifies a pinned Butler download.
- Pushes and pull requests run 128 required tests. The full 17-test editor smoke suite remains available manually.

## [1.5.1] — Stable · Build 42.1.0.35

**Maintenance & Quality** — Project format 3 is unchanged. Projects saved in HANNES 1.5.0 open directly in 1.5.1. For projects from 1.4.1 or earlier, use the [release that saved them](https://github.com/FrankysDevCorner/HANNES/releases). The existing error message now directs users to earlier releases.

### Naming and local data

- Replaced remaining TerraForge names in the editor, starter assets, events and exports. The companion now wears an H on its helmet.
- On the same browser profile and origin, HANNES migrates known settings, Academy progress and local libraries. Existing HANNES values take priority. An old key is removed only after the new copy is verified.
- Existing texture and PBR libraries stay in place. This storage migration does not change the project format boundary.

### Verification and distribution

- Added all seven naming and migration tests to the engine CI job and Windows launcher. Both check that the two test files exist before starting Node.
- Paired itch.io browser checks with the selected release. The published 1.5.0 build keeps its matching pre-rename test driver.

## [1.5.0] — Stable · Build 42.1.0.34

**Project compatibility** — Version 1.5.0 uses format 3 for project files, portable ZIPs and recovery. Keep earlier versions alongside their files. Open projects from 1.4.1 and earlier in their original version.

### Create and learn

- Open an editable example from Quick start, try a preset or compare parameter values in Properties.
- Follow contextual Academy lessons and inspect illustrated examples in the Node Handbook.
- Set a working resolution for new nodes and templates in Project settings.

### Compare and save

- Compare two snapshot previews with a movable divider or open Present from the 3D view.
- Protect snapshots, choose retention limits and export individual snapshots as standalone projects.
- Restore recent drafts from local browser storage. Save a project file for an independent backup.
- Share repeated data across snapshots and avoid parsing portable project data twice during import and export.

### Interface and distribution

- Keep export and Terrain Composer actions visible in compact windows. Settings retains its height across tabs.
- Center Academy and Node Handbook on resize until manually positioned. Keep the companion away from dialog actions.
- Align studio controls, monitor tabs and toolbar hover colors. Texture and PBR previews now share a 96 × 96 frame in Library → Assets.
- Separate the [user guides](USER-GUIDE.md) and application from development files and tests.

## [1.4.1] — 2026-12-11

### Added

- GitHub Actions workflow for engine regression tests and Chromium smoke tests.
- Release metadata consistency checks and representative functional node tests (73 engine tests in total).

### Changed

- Centralized runtime release metadata and corrected third-party notices.
- Improved readability of 14 JavaScript files and 210 import aliases while retaining compatibility adapters.
- Conservatively consolidated CSS rules and updated the technical audit.

### Known limitations

- Hosted CI passed all 73 engine tests and four Chromium smoke tests. Node coverage and CSS consolidation remain partial.

## [1.4.0] — 2026-12-11

### Added

- Refreshed Academy home and learning experience, with practical learning paths.
- Dependency-free automated regression suite for engine contracts, shared utilities, error handling and editor architecture.
- Local global error reporting with a dismissible, rate-limited notification.

### Changed

- Shared node executor map and explicit editor DOM initialization.
- Native editor confirmation, input and alert dialogs replaced with integrated HANNES dialogs.
- Improved source readability and shared utilities; initial CSS consolidation.
- Updated contributor documentation, architecture reference and technical audit.
- Includes the editor refinements documented in the preceding development milestone.

### Known limitations

- Automated browser coverage and exhaustive node execution coverage remain open. CSS consolidation is partial; see the technical audit.

## [1.3.2-rc.1] — 2026-12-10

### Changed

- Consistent SVG controls, menu layout, branding and help icon alignment.
- Improved graph connection visibility, socket interaction and parameter controls.
- Disconnect individual connections from wires or output context menus, with target selection and undo/redo.
- Removed Wireframe mode from the 3D Preview.

### Fixed

- Update notifications are available independently of the mascot.
- Group parameter visibility and connection handling.
- Consistent node availability checks inside groups, including contextual node selection.
- Improved scrollbar clearance and control alignment.

## [1.3.1] — 2026-12-09

### Added

- Eight additional script examples with heightmap previews and explanatory comments.
- Interactive Academy lesson on vectors and vector fields, with expanded Node Handbook explanations.
- Asset deletion with confirmation and dependency checks for the current project and Library.
- GitHub repository link on the landing page.

### Changed

- Consistent initial window sizes and centered placement for comparable windows.
- Content zoom controls in window title bars, including the Library.
- Unified material and texture list layout, aligned actions and consistent scrollbars and hover behavior.
- Fixed Library controls remain visible while scrolling asset and script lists.

## [1.3.0] — 2026-12-09

### Added

- Shared window resize, expand and restore controls, including the Library, and independent content scaling in supported studios and readers.
- Direct texture, PBR set and material preset exports from the Library.
- Automatic portable project saving when referenced Library assets are required.
- Optional asynchronous stable-release checks with a short timeout and no automatic installation.
- Interactive Academy experiments for heightmaps, noise, Voronoi and erosion.
- Automatic biome distribution by height or slope, with external masks retained. The workflow remains under evaluation.

### Changed

- Unified window headers, default UI scale and graph branding.
- More focused contextual node suggestions and improved biome previews.
- Improved startup progress display and mascot behavior.

## [1.2.0] — 2026-12-08

### Added

- Getting Started Academy section covering the toolbar, nodes, groups, frames, sticky notes, published controls, previews, library, workspace and project workflows.
- Local SVG illustrations shared by the integrated and offline Academy.

### Changed

- Centralized UI typography with larger labels and descriptions.
- Move circular parameter help icons beside controls; remove the extra Before/After button while retaining contextual help and the Compare panel.
- Limit Academy illustrations to 640 px, shrinking only when space requires it.
- Streamline the landing page and README.

## [1.1.0](https://github.com/FrankysDevCorner/HANNES/releases/tag/v1.1.0) — 2026-12-07

### Added

- Godot GLB export with embedded PBR textures and optional static collision.
- Terrain Wizard for editable starting landscapes.
- Local, compatible node suggestions and contextual parameter guidance.
- Visual parameter examples and expanded Academy fundamentals covering heightmaps, Voronoi, Perlin noise, fractal noise and erosion.
- Stylized terrain material presets and related learning examples.

### Changed

- Support material textures up to 4096 pixels per axis and 64 MiB per
  image file.
- Preserve source texture dimensions when applying PBR sets instead of
  forcing a 512 × 512 conversion.
- Allow the Material Studio dialog to be resized, with minimum size
  constraints and global UI scale awareness.

### Fixed

- Align texture validation between the asset library and material
  assignment workflows.
- Refine scrollbar styling in Material Studio and the PBR Asset Editor.
- Prevent overlapping controls during normal Material Studio resizing.

## [1.0.0](https://github.com/FrankysDevCorner/HANNES/releases/tag/v1.0.0) — 2026-12-07

Initial public release of HANNES, build 42.1.0.22.

- Visual node-based procedural terrain creation and interactive 3D
  preview.
- Terrain generators, filters, erosion, templates and export workflows.
- Material Studio and PBR asset workflows.
- Terrain analysis and performance monitoring.
- Integrated Academy and Node Handbook.
- Local-first project workflows without required accounts or cloud
  services.
