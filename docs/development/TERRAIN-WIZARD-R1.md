# Terrain Wizard R1 — HANNES 1.6.0 Development

Base: maintainer-accepted 1.5.7 Development build 42.1.0.44. The Wizard joins that work in 1.6.0 instead of publishing a separate 1.5.7 release. Build 42.1.0.45 is a private acceptance build.

## Workflow

1. **Landscape** — eight calculated landscape cards (Rolling hills, Mountain ridges, Desert dunes, Islands, River valley, Building sites, Plateaus, Block terrain), or direct Empty project. All existing starter templates remain in the Library and quick start.
2. **Customize** — editable integer seed/randomization, feature size, relief, authoring resolution (128–2048), optional terrain style (Terrain only, Diorama, Toon, Low Poly, Clay, Painted). Feature size changes real generator scale, frequency or formation settings; Relief alters graph height samples. Physical terrain meters remain an export setting. No graph changes during the wizard.
3. **Review** — actual generated node labels, selected settings and draft. On confirmation, the existing Library insertion path unwraps the transient recipe into ordinary connected nodes and the existing auto-arrange/evaluation path runs. No new operation, project format, dependency or stored wizard-only data is introduced.

The draft is a calculated top-down colored hillshade of the same recipe at up to 128², including evaluated material layer colors; it is not the final 3D mesh, PBR rendering or output-resolution result. Placement counts and fine details can vary with resolution. Preview computation is bounded, synchronous and debounced (100 ms); the main project's worker, graph, context and live preview are not touched. Card thumbnails use evaluated default recipes and are cached in memory. All previously shipped Library templates remain unchanged.

New projects can be opened from Project → New Project or from the optional empty-graph quick start. No automatic wizard launch was added. The existing replacement confirmation remains in place for a nonempty graph, groups, frames or snapshots; replacement is a single undoable project-switch action preserving the previous project context. Cancel and Escape leave the active graph untouched.

## Verification

- 161/161 JavaScript tests; the new tests evaluate every profile at full 512², at the bounded 128² preview, and all six surface choices. They check deterministic graph/data, finite output, eight default building sites, actual effect of parameters, and invalid input handling.
- Exact 236-test required inventory verified; 8/8 offline deployment checks.
- Three targeted Chromium tests passed: Wizard create/customize/back/invalid seed/preview/replacement cancellation/Undo/Redo; snapshot retention/export and restoration across New Project; existing quick start and Library examples.
- Actual screenshots inspected for all three steps at 1366×768; window bounds and horizontal overflow checked at 1920×1080, 1280×720 and 390×844. Internal body scrolling keeps footer accessible on shorter windows.
- User and itch packaging tests passed. No external repository or release changes. Full hosted CI, complete browser suite, reproducible QuickJS rebuild and maintainer acceptance still pending.

## Maintainer acceptance

1. Open from the blank project's quick start or Project → New Project. Select a landscape, move to Customize, change seed, feature size and relief, and choose a different surface style. Check the draft reacts.
2. Switch resolution to 512 or 1024, review the listed actual nodes, create the project. Verify generated node parameters and authoring resolution; try editing nodes in 3D.
3. Open Building sites and change relief; fewer suitable draft sites is valid. Compare the final placement count with the draft.
4. Open New Project with existing work, use Cancel/Escape, then Empty project and confirm replacement after saving. Undo restores the previous graph and project context.
5. The Academy, GLB 16×16 export, Game Design nodes and all Library templates from the accepted base remain available.

## Quick Start UX refinement — build 42.1.0.46

Maintainer feedback: move the existing Quick Start visibility preference to HANNES Settings → App, promote Terrain Wizard to a full-width primary action above the three example cards, and remove the redundant Your First Terrain shortcut from Quick Start. The lesson remains available in the Academy via the toolbar. The original browser storage key is unchanged, so previously saved preferences continue to apply. Updated the help tooltip, Quick Start guide, and matching in-app/offline Academy lesson. No wizard algorithms, project data, or other editor behavior changed.

Verification: 161/161 JavaScript tests; targeted Chromium Quick Start, preference persistence, and Wizard workflow; screenshots visually inspected at desktop size, with Quick Start layout bounds checked at 1920×1080, 1280×720 and 390×844.
