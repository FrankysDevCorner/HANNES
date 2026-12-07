# Changelog

All notable user-facing changes to HANNES are documented here.

## \[Unreleased\] — 1.0.1 candidate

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
