# Texture Generator R8 — Studio and Library refinements

Private review build, based on the R7 developer package. Release identity is unchanged.

## Changes

- New Material Studio drafts open directly with the existing default four layers (Sand, Grass, Rock, Snow, in ascending elevation order). Empty explicit layer lists are also recoverable. Apply is still required to commit edits.
- New Biome Designer nodes start with the same four named/color-coded surfaces; mask distribution remains the default. Existing saved graphs and template recipes retain their original definitions, including the historical three-biome fallback.
- The PBR Asset Editor search and Material name controls share a baseline.
- The Library's Assets view has a 1180 CSS-pixel minimum width when the viewport permits, clamped to available space. Desktop action buttons stay on one row; narrow screens can wrap.
- Material Studio's layer list, inspector and Material Library use consistent narrow scrollbars. The asset list has its own bounded vertical scrolling region.
- The main Library restores Edit/Rename actions for textures, PBR Sets and material setups. Each row has one Delete action. Deleting assets referenced by the open project or another Library asset is blocked with an explanation. The asset store rechecks Library references transactionally.
- Saving a generated/assembled PBR Set or a Material/Biome Setup with an existing unique name asks for explicit overwrite confirmation. The replacement retains the existing asset ID. Multiple same-name records require a distinct name or editing a specific record. Existing material assignments are snapshots and are not rewritten.
- Standalone texture blobs remain immutable and content-addressed. A different image receives a new asset ID; existing textures may be renamed or removed when unreferenced. Replacing a PBR Set retains its original individual image records, rather than silently deleting them.
- No global Undo or Texture Generator Undo behavior is changed. Material Studio itself already had only Cancel and Apply in its footer.

## Verification

- Engine quality gate: 190/190 required tests; byte-identical QuickJS rebuild verified.
- Deployment quality gate: 8/8 required tests.
- Distribution test: passed.
- Browser smoke: five affected cases passed (Library asset actions, Material Studio layers, Biome Studio connected workflow, Biome Studio PBR surfaces, Texture Generator). After the final PBR editor confirmation change, reran the Library, Material Studio and Texture Generator cases; 3/3 passed. The tests cover desktop toolbar layout, small-screen containment, PBR search alignment, edit/delete, confirmed and cancelled overwrite, stable IDs, four initial layers and scrolling a populated Material Library.
- Full browser smoke/security inventory was not rerun for this private review build. Practical acceptance and release are pending.

