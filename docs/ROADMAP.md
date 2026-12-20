# HANNES — Roadmap

Planning snapshot: 2026-12-20. This is a living planning document, not a delivery schedule. Releases require maintainer approval.

**Easy to learn. Powerful by design.** HANNES is a free, local-first procedural terrain studio, with an emphasis on understandable workflows and productive game-development exports.

## 1.9.3 — Performance & Responsiveness

- [x] Opt-in cooperative cancellation of obsolete evaluation requests.
- [x] Retain terrain and preview results across view-only interactions and group navigation.
- [x] Visible calculation and node-level progress.
- [x] Maintainer acceptance and release approval.
- Full hosted quality gate required before publication.

## 1.9.2 — UI Maintenance

- [x] Visible Graph header status and aligned window controls.
- [x] Script Editor scrollbar clearance and consistent Resolution controls.
- [x] Maintainer acceptance and release approval.
- Full hosted quality gate required before publication.

## 1.9.1 — UX & Reliability

- [x] Consistent window ordering, keyboard and focus behavior.
- [x] Project replacement and unsaved draft safeguards.
- [x] Library search and dialog terminology fixes.
- [x] Independent follow-up review and targeted regression checks.
- Full hosted quality gate required before publication.

## 1.9.0 — Game Worlds

- [x] Six game-oriented templates with editable graphs and textured surfaces.
- [x] Balanced default template relief and improved texture variation.
- [x] Consistent studio and dialog controls.
- [x] Maintainer acceptance and release approval.
- Full hosted quality gate required before publication.

## 1.8.0 — Stable

- [x] Seamless procedural textures and six-channel PBR Sets.
- [x] Material and Biome Studio workflow, shared collections, named saves and consistent properties.
- [x] Maintainer acceptance and release approval.

## 1.7.1 — Maintenance & Quality

- [x] Remove unused editor code and simplify the internal adapter imports.
- [x] Check registry compatibility and restore test runner support for Node.js 24.
- [x] Preserve project format 3 and the existing feature set.

## 1.7.0 — Released

- [x] Native hexagonal grid generator and two editable starter templates.
- [x] Native settlement plan generator and three compact Game Design templates.
- [x] Optimized Hexagonal Cells script example; unchanged script isolation.
- [x] Fix contextual 3D toolbar overflow.
- [x] Maintainer acceptance of the development package.
- [x] Published after maintainer approval and hosted regression checks.

## 1.6.0 — Release scope

### Terrain Wizard and Game Design R2

The accepted 1.5.7 development work is included in 1.6.0 instead of a separate release.

- [x] Optional three-step Terrain Wizard with calculated draft preview, editable native graph, seed, feature size, relief, resolution and optional material style.
- [x] Direct Empty project action and optional access from the existing quick start.

- [x] Exclusion Zone: editable protected area with complementary masks.
- [x] Bridge Anchors: two level landing pads without altering the span between them.
- [x] Settlement: seeded building sites within an editable boundary, with spacing and slope limits and a measured placed/requested count.
- [x] Unified contextual 3D editing; independent mask resolution and mask-only workflows inherited from previous releases.
- [x] Start with node categories collapsed.
- [x] Three editable Game Design templates with calculated previews.
- [x] Academy workshop covering the three placement tools; offline and in-app guide share the same lesson.
- [x] Optional 16 × 16 GLB mesh layout (256 chunks), without changing the existing geometry cap, default single-mesh layout or texture resolution.
- [x] Updated roadmap and export guide.
- [x] Maintainer acceptance of the development package, including Wizard and Academy. Practical Godot testing continues on target hardware.
- Full hosted CI, including reproducible QuickJS rebuild and browser regression coverage, is required before publication.
- [x] Maintainer authorized the Stable release. Package and publish only after the release quality gate passes.

## Released milestones

See [Changelog](CHANGELOG.md) for precise release details. Earlier releases through 1.4.1 established the foundation; the following later releases build on them. Outstanding investigations are consolidated below.

- **1.5.6 — Transparent terrain resolution:** explicit generator/output resolution policy, independent auxiliary raster grids and per-port readouts.
- **1.5.5 — Godot Export & Workflow:** single or 2 × 2, 4 × 4, 8 × 8 GLB chunks; shared Export dialog, compact Terrain Layout/World Studios, Biome Studio and mask-only editing.
- **1.5.4 — Rivers, slopes and connected 3D tools:** River Path, degree-based slope masks, context-aware placement controls and practice lessons.
- **1.5.3 — Game Design:** Road / Path, Building Pad, 3D editing, Game Design templates, initial Academy workshop and landing-page alignment.
- **1.5.2 — Security & Performance:** isolated QuickJS execution, project-scoped consent, worker evaluation and automated quality gate.
- **1.5.1 — Maintenance & Quality:** naming migration, local data and maintenance.
- **1.0–1.4:** established the terrain editor, materials, local Library, Academy, portable projects and Godot export.

## Terrain Wizard acceptance

- Check the landscape cards, direct empty-project route, customization, preview updates, review, and resulting editable graph.
- Verify cancellation leaves the current project intact, and confirm replacement/Undo with existing snapshots.
- Leave the current editor and all Library templates available to experienced users.

## Ongoing maintenance and investigation

- Collect real-world feedback on node combinations, independent raster sizes, 3D workflows and Biome Studio. The maintainer reports that resolution readouts now work correctly; monitor for recurrence rather than add speculative fixes.
- Compare 8 × 8 and 16 × 16 GLB layouts on representative scenes and hardware. A larger chunk count can increase draw calls; headless import tests do not establish GPU performance.
- Continue regression coverage, CSS consolidation and checks on small viewports, large texture channels, portable projects and memory responsiveness as relevant.
- Investigate reducing redundant image storage and Base64 overhead only if measurements justify the change. Preserve portability and project compatibility.
- Evaluate potential Game Design nodes against existing functionality. No additional nodes are approved merely by appearing on this roadmap.
- Keep tutorials practical and short; a video plan can be developed without a deadline.

## Independent Godot Toolkit

HANNES Terrain Toolkit for Godot is a separate MIT-licensed addon with its own repository, version, documentation and release approval. The Studio GLB export does not require the addon. Future addon features belong in its own roadmap.

## Scope

HANNES remains a procedural terrain and heightmap editor. Material workflows support that purpose. A general-purpose texture suite, game engine, runtime asset spawning system or 8K support is not part of this plan. No additional release is automatic.
