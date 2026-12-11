# HANNES — Roadmap

Planning snapshot: 2026-12-11. No delivery dates are promised.

## Released — 1.0.0

The initial public release is available at https://github.com/FrankysDevCorner/HANNES/releases/tag/v1.0.0.

## 1.4.1 — Release preparation

- [x] Technical refinement T10–T17 completed.
- [ ] Verify hosted CI and browser smoke tests.
- [ ] Publish after maintainer approval; update demo and screenshots.

## 1.4.0 — Released

- [x] Academy refresh and technical refinement series completed.
- [x] Dependency-free regression suite and technical audit.
- [x] Publish the GitHub release.
- [ ] Expand browser and node execution coverage; continue CSS consolidation.

## 1.3.2 — Previous development milestone

- [x] Editor refinements through R18 accepted by the maintainer.
- [x] Final release candidate smoke test and publication after maintainer approval.
- [ ] Landing-page screenshots and minor cosmetic follow-up, independently of editor release.

## Released — 1.3.1

- [x] Window and Library refinements, asset deletion, script examples and vector learning content.
- [x] Maintainer acceptance of the development rounds.
- [x] Published 1.3.1.

## Released — 1.3.0

- [x] Window controls, Library exports, portable projects, guidance and Academy experiments.
- [x] Maintainer functional acceptance.
- [x] Maintainer verified actual update notification.
- [ ] Monitor intermittent 3D preview issues.
- [x] Publish 1.3.0 after maintainer approval.
- [ ] Revisit biome workflow usability; automatic distribution remains under evaluation.

## Released — 1.2.0

- [x] Add Getting Started lessons and local illustrations.
- [x] Consolidate typography and parameter-help patches.
- [x] Prepare version metadata and streamline public documentation.
- [x] Final maintainer approval and publication of 1.2.0.

## Released — 1.1.0 and outstanding verification

- [x] Material Studio R3 resizing accepted by the maintainer.
- [x] Larger texture assignment received positive manual feedback.
- [x] Draft internal DevLog and public Changelog.
- [x] Draft architecture overview, contribution guide and roadmap.
- [ ] Verify 4K and 64 MiB boundaries, invalid inputs and material preset round trips.
- [x] Maintainer confirmed project save/reopen with large textures.
- [ ] Verify portable export/import and existing size limits.
- [ ] Check memory usage and UI responsiveness with several 4K channels.
- [ ] Regression check UI scales, small viewports and other dialogs.
- [x] Prepare version metadata and public documentation locally.
- [x] Add Terrain Wizard, contextual guidance and expanded Academy fundamentals.
- [x] Add Godot GLB export; import and scene placement confirmed by the maintainer.
- [ ] Confirm runtime collision in Godot and final browser smoke test.
- [x] Integrate reviewed changes into the public repository.
- [x] Obtain final maintainer approval and publish 1.1.0.

## Future investigation — not committed

- Evaluate reducing duplicate runtime image data and Base64 overhead in project persistence. Preserve portability and compatibility; a storage redesign is not part of the current maintenance scope.
- Consider a lightweight reproducible developer test workflow without adding unnecessary files to the end-user distribution.
- Continue documenting engine contracts and extension points as development requires.

## Scope and priorities

HANNES remains a heightmap and procedural terrain editor. Material tools support that purpose; expanding into a general-purpose texture authoring suite or adding 8K support is not planned for the current release. No additional feature release or delivery schedule has been approved.
