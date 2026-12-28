# HANNES roadmap

For shipped work, see the [changelog](CHANGELOG.md). The items below are planning notes.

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
