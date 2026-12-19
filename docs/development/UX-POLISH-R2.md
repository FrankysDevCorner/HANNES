# UX Polish R2 — private review

Baseline: HANNES 1.9.0 UX Polish R1. This is a private developer build, not a release or version change. It addresses the remaining items in the independent R1 UI/UX follow-up of December 19, 2026.

## Changes

| Finding | R2 treatment |
| --- | --- |
| Ctrl/Cmd+S saved the previous focused parameter value | Commit the active field before encoding the project, reject an invalid/incomplete value, and keep the field focused if it survives. |
| Esc silently discarded a just-typed Layer or Biome name | Commit the active field before evaluating the draft predicate. Cancel returns to editing; Discard closes the draft. Pending input also participates in the unload guard. |
| Library category hid matching templates | Typing a nonempty search clears the category and level filters relevant to the current tab. The initial Game Worlds category remains. Users can narrow the current results by selecting a filter after typing. |
| Esc closed a context menu/Handbook and restored the maximized graph | Register the context menu and learning readers in the shared stack. Register Academy's lesson popup separately so one Escape closes one layer. |
| Handbook differed from Academy | Both readers toggle from their toolbar launchers, restore focus, and permit graph editing when the graph has focus. A Handbook launched from a context menu restores focus to the graph. |
| Errors behind Library | A window-local notice mirrors errors at the active blocking dialog. |
| Ctrl/Cmd+S in blocking windows appeared to do nothing | The project is not saved while blocking dialogs are open; a visible notice explains how to continue. |
| Wizard did not reliably restore focus | Native draft guard protects its settings and returns focus to the launcher, including the Project menu summary. |
| Labels and Apply semantics | Create Group, Open Biome Studio, Open Portable Project; Script Editor uses Update Source (keeps the editor open). Other Studio Apply buttons continue to apply and close. The live and offline Academy and user guide use the current names. |

The PBR Asset Editor, Texture Generator and Node Appearance also use the native draft guard. It respects an in-progress asset save. Returning to a previously saved texture-generator signature does not prompt merely because other textures have been saved since.

## Boundaries

R2 introduces no nodes, runtime dependencies, export format changes or project-format changes. Browser-native unload warnings depend on browser support and user interaction. This is not a comprehensive new audit of every auxiliary name-entry form or native file picker, and cross-browser/touch behavior still requires practical review. Project revision tracking is conservative, as in R1. The public 1.9.0 release is unchanged.

## Regression evidence

The save test dispatches Ctrl+S during the input event itself, before the idle commit can run. Against the R1 source the test fails with the saved Seed 204 instead of 777; against R2 it passes, including a separate real Ctrl+S key press. The draft test types a Material and Biome name, immediately presses Escape, cancels the discard warning and confirms the typed name is preserved, then repeats Escape and explicitly discards. Other focused tests exercise the Library category search and a real malformed JSON import, nonmodal keyboard/focus behavior, PBR and texture draft confirmation, node appearance and Wizard focus.

## Test summary

- Engine quality gate: 194/194 required tests passed; pinned QuickJS rebuild byte-identical.
- Deployment quality gate: 8/8 required tests passed.
- Browser quality gate: 23/23 required isolation, permissions and migration tests passed.
- Distribution test: passed after final runtime edits.
- All six added browser smoke cases and the existing R1 modal safety case passed on their final targeted runs. The 60-case smoke inventory matches the actual test names exactly.
- The nine other selected existing regression cases passed, including Game Worlds/GLB, Studio and Library workflows, learning windows, Script Editor, texture generation, and keyboard shortcuts.
- The existing full Terrain Wizard workflow initially timed out at the click on Empty project after constructing the 512 × 512 terrain. The specifically targeted follow-up exercised that same replacement confirmation, Cancel, a focused Seed edit, discard confirmation and launcher focus restoration successfully with a smaller graph.
- Full 60-case smoke gate and practical cross-browser review remain required before release.
