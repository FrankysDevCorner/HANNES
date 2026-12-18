# HANNES 1.8.0 RC1 — Release candidate

Build 42.1.0.49. Based on the accepted 1.7.1 Texture Generator R8 developer package.
This is a private review candidate, not an authorized public release.

## Final refinement scope

- Material Studio: material asset list and layer list respond to resizing the Studio window, independently of browser viewport size. Scrollable assets consume the available inspector height; smaller stacked layouts retain their own bounded list.
- Academy: in-app lesson picker with a thin scrollbar, grouped choices, current lesson, completion marks, mouse selection, Arrow keys, Home/End, Escape and normal Tab navigation. Existing lesson IDs and saved progress are unchanged.
- Layer/Biome properties: material card labels and controls use the existing inspector's aligned grid. Compact sliders retain a label, range, numeric field and reset in narrow desktop panels; very narrow panels can stack.

The full 1.8.0 feature summary and compatibility notes are in the changelog.
No Windows-specific changes, new dependencies or Godot Toolkit changes are included.

## Review criteria

- Verify Material Studio list grows and shrinks while dragging the window border.
- Verify Academy lesson selection, scrolling, keyboard navigation and preserved completion marks.
- Verify Material/Biome layer captions sit beside their controls at ordinary desktop widths.
- Verify generated PBR Sets, saved setups, Library edit/delete and existing project workflows.

## Verification at packaging

- Engine quality gate: 190/190 required tests and byte-identical QuickJS rebuild.
- Deployment quality gate: 8/8 required tests.
- Browser isolation/permissions/naming quality gate: 23/23 required tests.
- Targeted developer smoke tests for the three final UI changes passed.
- Those three targeted smoke tests also passed directly against the extracted User distribution.
- Distribution test passed; User and itch ZIPs validated.
- The full 51-case editor smoke gate is run before publication and its final status is reported separately. All publication still requires maintainer approval.
