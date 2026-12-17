# Game Design R2 — private acceptance build
Base: HANNES 1.5.6 Stable. Target: 1.5.7 Development, build 42.1.0.41. Date: 2026-12-17.

## Scope
Three new native operations, existing placement/point editor and shared pad kernel.
- Exclusion Zone: editable closed polygon; complementary masks, no terrain change. Even-odd fill; unfinished polygons are empty.
- Bridge Anchors: two oriented pads, same-height (higher endpoint) or independent heights. Too-short spans produce no pads. No bridge mesh.
- Settlement: axis-aligned rectangular sites from a deterministic shuffled candidate grid; max count 32, no overlapping transition footprints, region and sampled slope checks. Height/span is user-controlled; no roads or buildings.
- Mask resolution can differ from terrain resolution; both exclusion masks share one resolution. Existing project format 3, no new dependencies. Existing projects open; new node types need this build or later.

## Local verification
- 158/158 JavaScript tests passed; the exact required inventory matches.
- 8/8 offline deployment checks passed.
- Distribution test passed for both user and itch packaging (including module relocation).
- Chromium: new R2 placement and mask-only workflow (all three nodes, dragging, undo, local preview) passed. Road Path, River Path, Building Pad and existing mask-only workflow passed (4/4).
- Synthetic flat inputs at 1024, 2048 and 4096 resolution completed for all three new operations with 512 mask resolution.
- Shipped QuickJS runtime, notices, build input hashes verified. Reproducible npm rebuild could not run offline (missing npm cache); runtime and lockfile unchanged from 1.5.6. Full hosted CI, complete browser/security suites and maintainer acceptance still pending.

## Maintainer acceptance
1. Extract to a new folder. Start HANNES normally; select Game Design in Nodes. Connect Noise to each new node.
2. Exclusion Zone: Edit region, click 3+ points, move and insert points; compare both mask outputs.
3. Bridge Anchors: Edit anchors, place opposite banks; inspect terrain and anchor mask. Try both elevation modes.
4. Settlement: Edit region, place a larger boundary, adjust site count, dimensions, spacing, seed and max slope. Check the placed count in the editing hint. Flat sites should be separate.
5. Connect terrain output and a mask separately, test mask resolution and save/reopen. Existing project files should remain unchanged.

Known out-of-scope item: resolution-readout flicker during recalculation remains as in 1.5.6. Godot Toolkit and public releases are unchanged.


## UX refinement — build 42.1.0.42

Following maintainer feedback, the default Max slope is 30°, existing saved settings are unchanged. Properties includes a measured site count (placed/requested), with advice when fewer fit. The status survives leaving local 3D placement and updates when editing parameters without a Terrain Output. It uses existing graph profiles and, for detached selected branches, a diagnostic job that returns no full raster to the editor. Node categories start closed; search and manual expansion remain available.

Verification of this revision: 158/158 JavaScript tests, distribution test, six targeted Chromium cases (palette search, R2 placement, Settlement status, geometry/quick-start preferences, node insertion, resolution readouts). All passed. Previous full CI/QuickJS rebuild limitations remain. No release or external repository changes.

## Starter templates — build 42.1.0.43

Three beginner recipes in Library > Templates > Game Design; existing examples retained:
- Protected Area: terrain remains unchanged; the exclusion mask drives a visible Albedo overlay. Allowed area is the complementary mask.
- River Crossing: a carved river and two same-height bridge landing pads. The bridge span is intentionally unchanged; no bridge geometry is generated.
- Meadow Settlement: eight separated building sites, editable region, seed and placement constraints.

All three recipes evaluated successfully at 128, 256, 512, 1024 and 2048; both bridge pads and all eight building sites were generated in each case. The thumbnail images were rendered from the actual evaluated recipes using the HANNES terrain viewer and resized to 128×128.

Verification: 158/158 JavaScript tests (expanded Game Design recipe regression), both targeted Chromium tests (all three new template insertions and existing Game Design workshop), distribution packaging test. No new nodes, dependencies, project format changes, Godot Toolkit changes or external repository changes. Full hosted CI and QuickJS rebuild have not been repeated.

## Academy, GLB layout and roadmap — build 42.1.0.44

Added the beginner workshop Protected Areas, Crossings and Settlements (lesson 37, about 15 minutes). The three existing practice templates, true graph wiring and related Handbook links are available from the in-app and offline Academy. Existing progress identifiers and all earlier lessons are unchanged.

The optional 16 × 16 GLB layout partitions the same sampled global mesh as the other layouts. The existing single-mesh default and the 1024 × 1024 mesh-cell cap remain unchanged. Heightmap and texture resolutions do not become 1024²; only exported mesh geometry has this cap. The default must not change based on heightmap resolution. The new option is included in the unified Export dialog. Small or low-poly meshes still clamp to nonempty chunks.

### 4096² native import comparison

A single synthetic 4096² raster with normalized height `0.5 + 0.22 * sin(6*pi*x) * cos(5*pi*y)` (x and y in [0,1]), physical width 1000 m, standard amplitude, a valid 16×16 RGB PNG, and static collision enabled was exported through the actual updated HANNES exporter. Both files were imported into fresh independent Godot 4.8.stable projects with the GL Compatibility setting and default importer settings, then loaded and instantiated in a headless runtime.

| Metric | 8 × 8 | 16 × 16 |
|---|---:|---:|
| Chunks | 64 | 256 |
| Mesh cells per chunk | 128 × 128 | 64 × 64 |
| Mesh triangles | 2,097,152 | 2,097,152 |
| Total stored vertices (including shared borders) | 1,065,024 | 1,081,600 |
| GLB size in bytes | 46,714,956 | 47,398,084 |
| Imported textured meshes | 64 | 256 |
| Imported native static collision bodies | 64 | 256 |
| One cold editor import elapsed, seconds | 22.73 | 20.51 |
| One subsequent headless scene load/instantiate, seconds | 4.57 | 3.99 |

Both imports and scene probes passed. The JavaScript regression compares every triangle index, position, normal, UV and chunk bounds against the single-mesh export, including the 4096² raster, and tests shared materials and clamping. The first benchmark attempt used an invalid synthetic PNG fixture; the fixture was replaced with a valid RGB PNG and both clean imports succeeded. Import/load timings are single-run observations on this host, not a statistically controlled performance result. No GPU FPS, runtime rendering or visual LOD transitions were measured; the larger chunk grid is an optional finer subdivision, not a universal performance recommendation. Compare on the maintainer's target hardware before deciding a preferred layout.

### Verification and next steps

159/159 JavaScript tests including the new 4096² regression; exact 233-test inventory checked; 8/8 offline deployment checks; three targeted Chromium cases (Academy → Handbook → template, all three R2 template insertions, 256-mesh GLB download with default and alternate export flows); distribution test for user and itch packages; both Godot 4.8 import probes. Full hosted CI, complete browser suite and reproducible QuickJS rebuild remain pending. Godot Toolkit and Terrain Wizard unchanged; Wizard redesign is a separate discussion for 1.6.0. No external repository or release changes.
