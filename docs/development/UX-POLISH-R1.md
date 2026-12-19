# UX Polish R1 — private review

Baseline: HANNES 1.9.0. This is a private developer test build, not a public release or a version change.

## Data protection and window behavior

- Opening a JSON or portable project prompts before replacing an existing project and clearing undo history. Cancel leaves the workspace and history intact; for portable packages the prompt occurs before importing assets. Failed loads do not reset history.
- Browser unload protection tracks edited project revisions and drafts in the registered custom windows. A successful project save or portable export records the saved revision. Browser-native unload warnings depend on browser support and user interaction.
- Script Editor, Material Studio, Biome Studio, Terrain Layout Studio, World Studio, and the custom-node form protect unapplied drafts when dismissed. Continue editing keeps the window and its draft intact. Terrain Wizard also keeps its settings when project replacement is cancelled and protects changes on dismissal.
- One shared stack orders registered custom windows; native dialogs retain their top-layer behavior. Escape dismisses only the top registered window, rather than also closing its parent or restoring a maximized workspace. Backdrop dismissal requires a deliberate press on the backdrop; dragging from inside does not dismiss the overlay. Focus returns to the launcher when it still exists.
- Selecting a graph node focuses the graph for its keyboard shortcuts. Ctrl/Cmd+S saves the project outside dialogs rather than triggering the browser's page-save action. Reset Layout also restores frame and minimap visibility. The misleading Save Group action is labelled Save Project; the serialization scope is unchanged. Simple error notices use only OK; destructive confirmation buttons use the danger treatment.

## Review scope

This is the first maintenance pass, not a complete audit remediation. Remaining items include the native PBR Asset Editor and Texture Generator draft/unload paths, nonmodal Academy/Handbook behavior, broader focus and keyboard checks, category-search feedback, naming and Apply semantics, and general visual consistency. The dirty-revision check is conservative: returning to a saved state through Undo may still trigger a warning. A browser warning cannot guarantee that a download was retained on disk. No new nodes, project format changes, runtime dependencies, or terrain/export features are introduced.

## Verification

- Quality Gate engine: 194 required tests passed; pinned QuickJS byte-identical rebuild verified.
- Quality Gate deployment: 8 required tests passed.
- Quality Gate browser: 23 required isolation, permissions, and migration tests passed.
- 15 distinct focused smoke tests passed (World Studio also passed on a separate final rerun). They cover graph focus, nested Escape, backdrop text drag, project replacement cancellation and confirmation, browser unload state, layer actions, Biome and Material Studio, Script Editor, snapshots, Terrain Wizard, World Studio, Terrain Layout Studio, Library asset actions, learning windows, recovery, toolbar and keyboard workflows. The new named test is in the required smoke-test inventory.
- Distribution test passed after the final code changes.
- Full browser smoke inventory and a practical review in Franky's browser remain release gates. This build has not been published.
