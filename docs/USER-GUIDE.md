# HANNES 1.10.1 Stable — User Guide

**Development · English interface**

HANNES is designed to be explored one workflow at a time. This guide explains how to combine tools; the in-app **Node Handbook** is the reference for individual node parameters, ports and examples. Start with the [Quick Start](QUICK-START.md) if you have never used HANNES before.

The welcome screen showcases built-in template landscapes in three slowly sliding sets. Click **Enter Editor** to initialize the workspace, or **Explore Academy** to read the offline lessons without entering the editor. The showcase colors, lighting and cutaway bases are illustrative. There are no slideshow controls; system reduced-motion preferences display a static gallery. The local-first information explains browser storage and local file saving; see [Privacy](PRIVACY.html).

## Terrain Wizard

Open **Project → New Project** or **Terrain Wizard** on an empty graph's quick start. Choose a landscape (including game-development building sites or river valleys), then adjust Seed, Feature size, Relief, Resolution and optional Surface style. The draft is calculated from the same native nodes at up to 128 × 128 for fast feedback, so fine details and placement counts can differ from the final resolution. Feature size controls landform size or frequency, not physical world dimensions; specify meters when exporting GLB. Relief alters actual height samples.

Review the connected node list and select **Create project**. The resulting graph is fully editable, starts at the selected authoring resolution, and uses the ordinary output and evaluation workflow. The wizard changes nothing in the current project before confirmation. If you already have work or snapshots, confirm replacement only after saving as needed; Undo restores the previous project. **Empty project** bypasses the wizard. Existing Library templates and quick examples remain available.


## Find the right workflow

| I want to… | Start here |
| --- | --- |
| Make a first landscape | [Build a terrain](#1-build-a-terrain) |
| Learn a node or reuse a graph | [Learn and organize](#2-learn-and-organize) |
| Change the appearance of a terrain | [Materials and assets](#3-materials-and-assets) |
| Inspect erosion or elevation | [Analysis](#4-analyze-a-terrain) |
| Make contour maps or tiles | [Maps and export](#5-maps-and-export) |
| Transfer a project to another machine | [Save and transfer](#6-save-and-transfer) |
| Adjust the UI or solve a problem | [Workspace and troubleshooting](#7-workspace-and-troubleshooting) |

## 1. Build a terrain

**Working resolution:** Settings → Project → Terrain sets the default for new generators, built-in templates and explicit resampling nodes. Existing projects keep their settings. Terrain processors inherit their input resolution; when two equal terrain or mask inputs differ, the larger grid (sample count, first input on ties) is used. Auxiliary masks and vector fields are sampled on the primary terrain only for that calculation. The original source remains unchanged.

- Generators choose a resolution. Generators with an optional input use **From input** by default; select **Custom** to generate on a deliberately different grid.
- **Terrain Output → Terrain resolution** preserves the incoming grid by default. Choose a target width to resample the final terrain while preserving its aspect ratio; upstream generators are not automatically regenerated. Textures keep their independent resolutions.
- **Mask resolution** in Mask Painter, Road / Path, River Path and Building Pad lets you use a separate mask grid. The game-design nodes still modify terrain on its original grid. Other terrain-derived masks inherit the working grid and can be resampled explicitly.
- **Resample** remains the deliberate size-changing operation. Composer and World retain their tile-size and world-size controls; Seamless Terrain retains its structural grid. Spherical maps keep their 2:1 aspect ratio.

Larger raster and texture resolutions can increase memory and computation time substantially.

Small readouts under the graph port names show the measured incoming and outgoing raster sizes. Terrain Output nodes also show the evaluated final size. The readouts update after evaluation; unevaluated ports stay blank rather than displaying a guessed size. Materials with different map sizes show “Mixed sizes” and list their individual maps in the tooltip. No additional evaluation is required.

The Graph is a data-flow diagram, not a sequence of commands. Each node produces data for the next node. Changing an upstream parameter can affect every connected downstream result.

**A minimal terrain:**

1. In the Nodes palette, search for **Noise** and **Terrain Output (Simple)** and add them to the Graph.
2. Connect the Noise heightmap output to the terrain output heightmap input. The output node gives the preview and export workflow a destination.
3. Select Noise and change its seed in Properties. Compare the result in 3D View. Undo if needed.
4. Add a filter or erosion node between the generator and output to transform the terrain. Use the Handbook to check its required inputs and compatible outputs.

A heightmap is a scalar raster. Some nodes use the same port type for masks or image-bearing fields; matching port types does not guarantee that two fields have the same meaning. Vector fields describe directions, and material ports carry surface data. Read the relevant Handbook entry before connecting unfamiliar nodes.

Use the **Output** selector in **3D View** when a graph contains several terrain outputs. Orbit with a drag, zoom with the wheel, pan with a right-drag and use **Reset camera** if you lose sight of the terrain. Preview height and lighting controls are for inspection; do not assume they change exported elevation values.

### 3D View tools

The five fixed icons stay in order as you resize the panel. Hover for the tool name or use Tab to focus a tool. Space toggles a focused checkbox.

| Symbol | Action |
| --- | --- |
| Home | Reset camera |
| Orbit | Auto-rotate |
| Stacked layers | Cutaway |
| Screen with play symbol | Present |
| Circular arrow | Restart 3D View if rendering stops |

Find River Path, Road / Path, Building Pad and Sculpt Layer under **Game Design**. Crater Stamp is under **Modifiers**. Normal, Bump and Roughness Map Generators are under **Materials**, and Color Region Extractor is under **Masks**. A gold icon with a dot marks an available editing tool. The same icon turns green during editing. Select it again to finish. Select a node on the active output branch to see its tools and those of its inputs, nearest first. Select the output to see the whole branch. Click a tool to edit its node and show its Properties. The strip stays in place until you select a node in the graph. Numbers distinguish tools with the same symbol. Hover to see the type and custom node title. A shared input appears once. Bypassed nodes have no active tool. If the panel is very narrow, scroll the tool strip horizontally.

### Editing inside node groups

Select a connected group or its downstream output to see the tools used by that branch. Click a tool to open its group and select its node. Hover over the tool for its instance path. The graph breadcrumb takes you back. Inside a group, select a node to narrow the tools to its branch.

**Shared groups:** The preview uses the input of the chosen instance. Editing the internal node changes its shared definition, just like editing its Properties. All instances of that definition receive the edit. For independent changes, use an independent copy. If group parameters control pad placement or crater position, use those parameters instead of dragging the tool.

### Painting fields and editing splines in 3D

Select **Mask Painter**, **Field Painter** or **Spline** under **Masks**. Connect the node to the active output, directly or through other nodes. Use one planar terrain without edge wrapping. The 2D canvas in Properties remains available.

- **Mask Painter** requires a heightmap. Use the brush to paint, erase or smooth. Green shows the evaluated mask over the input terrain after each stroke. A stronger tint means a higher value.
- **Field Painter** uses the same overlay for masks and material weights. Height and scalar modes show the actual field with Raise, Lower, Flatten and Smooth. Set the field type in Properties before activating the brush.
- **Spline** uses the path button. Tap to add a point or drag a handle to move it. Use Properties to switch curves, close or fill a shape, adjust point width or remove points. The overlay shows the profile mask, including when you use the distance output.

Without a reference, a mask or spline uses a flat surface. During editing you see the selected stage before downstream transformations. Select the green tool again or press Escape to return to the final result. Use global Undo for an entire brush gesture.

### Rivers and slopes

Open **River Bend** from Game Design and select **River Path → Edit river**. Place points from source to mouth. Use + to insert a bend. Bed and bank widths use percentages of the shorter terrain span. Depth and total drop use fractions of the full vertical range. Low ground may reduce the drop or deepen the cut upstream. Keep bends apart and avoid crossings. The river mask includes the banks. This tool shapes the ground without simulating water.

Open **Gentle Ground**, set **Material → Channel: Albedo** and select **Slope Mask**. In Degrees mode enter the width, length and full vertical span in metres. White marks the selected range. A slope mask alone cannot guarantee walkability. Existing projects retain Relative mode. Keep copies for older builds, which cannot interpret Degrees or River Path.

### Roads and building sites

In **Library → Templates**, choose **Game Design** and use **Insert nodes**. Open **Roads and Building Sites** in Academy for a guided exercise. Select **Road / Path** and choose **Edit path** to add points, or select **Building Pad** and choose **Place pad**. Use a single planar terrain and connect the Terrain output. The mask socket is optional. Drag a grip and release to commit one edit. Escape cancels a drag. Choose **Done** to return to the final terrain.

Use **Mountain Road** to compare height profiles, **Hillside Settlement** to practise level foundations and **Village with Road Network** to explore graph order. Keep a separate copy when sharing projects with older builds that lack these nodes.


### Hexagonal terrain and strategy maps

Add **Hex Grid Generator** from **Generators**. It outputs three matching-resolution fields: **Heightmap** (seeded flat elevations), **Border Mask** (cell edges) and **Cell Mask** (the complementary interiors). The Seed changes elevations but never grid geometry. Use Orientation to switch between pointy-top and flat-top hexagons; Cells across controls their nominal size. Set Height variation to zero for a level board and Border width to zero to disable the border. Fine cells and thin borders need sufficient raster resolution.

Try **Hex Kingdoms** for a flat color map (top view, Channel: Albedo) and **Hex Highlands** for raised tiles. Both examples are editable through the normal Library workflow. The generator produces terrain rasters and masks, not discrete gameplay tiles, hex meshes, navigation or a separate map editor.

### Settlement layouts

Choose **Village Layout Basics**, **Coastal Village Layout** or **Village with Protected Grove** in Library → Templates → Game Design. Select the **Settlement Layout** node and adjust its seeded Organic or Regular layout, settlement size, building density, building size and road width. The optional Area Mask defines eligible space; the optional Exclusion Mask blocks space. The connected terrain provides a reference grid; the mask resolution can be chosen independently.

Building, Road and Plaza masks identify separate features; Settlement Mask includes the permitted settlement envelope. Connect these masks to your own terrain or material nodes. The layout does not change elevations, automatically evaluate slope, generate meshes or create navigation. Use masks to avoid unsuitable areas. For slope-aware level building sites, use the existing **Settlement** node instead.

## 2. Learn and organize

Press / in the editor, type dunes and press Enter. Escape clears a search. Press Escape again to leave the search box. Press Shift+P to open Parameter presets. Select Drifting sand and check the values before applying. Change Frequency to 9 and the preview shows how to return to 6. Applying the same values twice is disabled. Undo returns to the previous settings.

Click the question mark next to Asymmetry. Compare two fixed examples with the current value, reset default and range. When a lesson is available, the Academy button opens the first lesson listed in Properties. Select Noise and press Shift+L to see its related lessons.

| Shortcut | Editor action |
| --- | --- |
| / | Focus the visible node search and select existing text |
| Shift+P | Toggle presets for the selected node when available |
| Shift+L | Toggle related lessons when available |
| Ctrl+S or Cmd+S | Download the active project, including snapshots |

Leave text fields and selectors before using these shortcuts. Open dialogs keep their own keyboard controls. You can also use the existing buttons and disclosure arrows.

Named presets are local to the browser. They save scalar values for a node type. Resolution, image files, scripts and custom group controls stay unchanged. Enter a **Name**, then choose **Save** to keep your current settings. Applying a preset fills the name field; choose a different name to save a new entry. Only your own presets can be deleted.

### Learning tools


Open **Academy** from the Graph toolbar for step-by-step lessons. Its movable reader stays available while you work; template links open the Library rather than inserting or replacing nodes automatically. The [complete offline guide](ACADEMY.html) contains the same lessons, with template previews and expandable wiring tables. Node Handbook links to relevant lessons. Getting Started covers the toolbar, node anatomy, graph navigation, frames, sticky notes, groups, published ports and parameters, Properties, previews, Library and project workflows. Behind the Algorithms explores heightmaps, Voronoi, Perlin noise, fractal noise and erosion, with interactive experiments in the integrated Academy. Contextual parameter help provides guidance where available; selected parameters also offer visual examples.

The Library can be expanded and restored using the control next to its close button. Open **Library → Templates** and filter by learning level or category. Choose **Game Worlds** for six editable, textured game-oriented landscapes, or **Emerald Valley** for a first landscape. The supplied templates use balanced default relief; the Template Height Remap can be adjusted or bypassed. The normalized height range is not a world-space height in meters. Insert as nodes to see the wiring; insert as a group when you want a reusable, compact graph. **Fit** brings the graph into view.

Click **Node Handbook** in the Graph toolbar at any time, even when Hannes is disabled. If a node is selected, its reference opens automatically. Search or filter by category to find other nodes. The Handbook describes ports, defaults, ranges and practical uses, and links to matching templates. Use **Browse all … matching templates** to find examples in the Library. Right-clicking a node and choosing **Node Handbook** opens that node directly.

For larger graphs, use the context menu to create frames and sticky notes, or select several nodes and use **Create Group**. **Auto Arrange** arranges selected nodes, or the whole graph when none are selected. Right-click a group and use **Open Node Editor** to inspect its contents; use the breadcrumb to navigate back. **Save as Custom Node** stores a group in the Library. Updates to linked library groups are explicit: **Publish to Library** and **Update from Library** are not automatic synchronization.

## 3. Materials and assets

Terrain shape and surface appearance are separate concerns. Start with **Rock & Grass Material Transition** or **PBR Elevation Layer Workshop** from the Templates library.

1. Select the **Height Material Layers** node in an appropriate material graph and open Material Studio from its Properties.
2. Add a layer (or choose **Load**). The left list selects the active layer. Use **Surface** in the right inspector for color and surface controls. Use **Assets** to assign textures or a PBR Set directly from the integrated Library. Choose Texture / PBR Set to replace the complete surface as in Biome Studio, or choose an individual map (including Albedo only) to override that channel. Click the × next to the assigned surface or map to remove it. Repeat for other layers as needed.
3. Switch between the illuminated **Sphere** and flat **Texture** previews in the center. Click **Apply** to update the terrain, or **Cancel** to discard unapplied edits.
4. Enter a **Setup name** and use **Save** above the layer list to save the complete layer configuration as a reusable Material Preset. **Load** opens the preset chooser.

**Library → Assets** offers three direct actions: **Import Textures**, **Assemble PBR Set** and **Generate Texture**. Only the selected editor or file picker opens separately. The asset catalog distinguishes individual textures, PBR Sets, Material Setups and Biome Setups. Use Edit or Rename to update an entry, and Delete to remove unused entries. PBR Sets and studio setups may be overwritten after confirmation; individual texture images remain content-addressed and unchanged. Selecting a texture or PBR Set assigns it to the active layer; loading a Material Preset replaces the draft layer stack. Library texture cards offer Export Image; PBR Sets and Material Presets offer Export ZIP with separate image files. Keep the original assets and use Save Project for transfers.

**Biome Studio:** In the Material tab, select a texture or PBR Set from the Material Library for a biome. Choose **Base surface** in the right-hand inspector to edit the uncovered terrain; choose **Biome settings** to return to the selected biome. All available PBR channels are assigned together, with the existing texture scale. The surface preview displays base color; the evaluated terrain uses the PBR maps through the existing material pipeline. Selecting an individual texture replaces the entire previous PBR assignment. Incoming terrain materials still take priority on uncovered terrain. New PBR biome projects require this updated editor to retain all channels.

**Texture variation:** In both studios, Texture Variation blends deterministic texture offsets; Macro Variation adds broad, terrain-space brightness changes to albedo. Increase either to make repeats less obvious. They are optional and default to zero for existing projects. The Game Worlds templates use them by default. Variation is baked into exported material images, not installed as a runtime shader in GLB exports. High-resolution bakes may take longer. Use 1.9.0 or later to retain these settings.

**Collections:** Open Collections in Library → Assets, create a named collection, then select existing textures and PBR Sets. Search collection names and open a collection in either studio. Collections reference assets without copying them; deleting a collection does not delete its assets.

When removing a biome, the remaining biomes keep their mask inputs and output connections as they move up the list. This works in the properties panel and in Biome Studio. A newly added biome starts without wires. Apply commits the draft in one undo step. If the deleted biome has an exposed group port, hide that port first. Other exposed ports keep their external IDs.

**Studio setups:** The Setup name, Load and Save controls remain above the layer list. Loading restores the saved setup name. Save under a new name for a separate copy, or confirm Overwrite to replace a uniquely named existing setup. Existing graph assignments remain unchanged until Apply. Material and Biome setups are separate because their distribution rules differ. Biome Setup saves biomes, distribution, base surface and transition softness locally; it does not save graph connections. Material Studio can feed material layers into the Biome Designer via the terrain connection; uncovered areas retain incoming materials. Both use the same Library textures/PBR Sets and collections.

**Script Editor:** Enter the name and optional description in the visible Library form, then choose **Save**. Choose **Load** to restore the selected source and its name/description; ports and controls are retained. On desktop, scroll the settings independently of the JavaScript editor. The Resolution slider and editable number follow the same layout as Properties. Update Source remains separate from Library saving. Choose a new name for a new copy.

**Texture Generator:** Choose **Generate Texture** in Library → Assets, select Sand, Rock, Grass or Snow, then adjust the seed, base color, detail scale, variation and material-specific control. Metallic defaults to zero for these natural materials. AO strength adjusts an approximate local cavity-occlusion map from the generated height field. Choose 256, 512, 1024 or 2048 pixels per tile. The interactive 256-pixel preview can show one tile or a 3 × 3 repeat and switch between Albedo, Normal, Height, Roughness, Metallic and Ambient Occlusion. Save Texture stores the color PNG; Save PBR Set stores all six maps with an OpenGL tangent-space normal map. Both are saved locally in the Library and can be assigned to existing material layers or exported using the existing asset export actions. The generator stays open after saving so you can change settings and generate another asset. Reset buttons restore that field’s default; Undo restores the previous settings edit without deleting saved assets. Generation is procedural and requires no internet connection. Large maps may take longer to encode and save. Seamless means the edges connect; repeated visual motifs may still be noticeable.

Try **PBR Map Production** to explore generated normal, bump and roughness maps, or **Biome Mask Workshop** and **Advanced Biome Distribution** to learn material distribution. The built-in showcase graphs can be explored without importing external textures.

## 4. Analyze a terrain

Use **Snapshots → Compare previews** to compare saved outputs. Drag the divider or use the keyboard slider. **Workspace → Before / After** compares nodes instead. Choose **Present** in the 3D View toolbar to inspect a terrain without the editor panels. Move the pointer to reveal controls and press Escape to return. Finish sculpting or placing craters first.

Analysis panels are hidden in the factory workspace. Enable them from **Workspace** when you need them. Each panel can be docked, floated, resized or expanded independently.

| Panel | Workflow |
| --- | --- |
| Terrain Cross-Section | Select a terrain output. Click two points on the map to define a line and inspect the elevation profile. **Reset line** starts a new measurement. The displayed height is normalized. |
| Terrain Time Machine | Add an eligible Hydraulic Erosion or Geological Evolution node. Choose the simulation and number of captured states, click **Capture timeline**, and scrub the slider. Use **Return to live terrain** when finished. Capture again if the graph changes. |
| Before / After | Choose two suitable graph nodes using the **Before** and **After** selectors to compare their terrain maps. |

Try **Terrain Diagnostics** for comparisons and **Watershed Channel Workshop** or **Seasonal Erosion Workshop** to explore simulation and drainage. Start with small resolutions and fewer captured states before increasing the workload.

## 5. Maps and export

The correct export depends on the selected node and its connected data. Right-click any processing node and choose **Export**. Select **All outputs (ZIP)** to package available output ports. Terrain Output nodes offer their specialized map settings and **Godot Terrain (.glb)** in the same dialog. For Godot, choose Single mesh or a 2 × 2, 4 × 4, 8 × 8 or 16 × 16 chunk grid in the same dialog. See [Node Export](NODE-EXPORT.md) for the full file layout and encodings.

- **Heightmap:** connect a **Terrain Output (Simple)**, right-click it, select **Export**, choose Heightmap and PNG or RAW. The exported heightmap is 16-bit. Use the target application's import settings to interpret its dimensions and elevation range correctly.
- **Contour maps:** insert **Topographic Atlas** and select **Contour Lines**. Inspect the contour-line and elevation-band previews. Export the node for color map PNGs and 16-bit masks. **Heightmap to Layer Map** and **Layer Map to Heightmap** are separate color-conversion tools; try **Hypsometric Round Trip** to learn them.
- **Material maps:** use **PBR Map Production** to learn surface map outputs. A material-layer node can export its evaluated layer masks and a separate portable Material Preset by selecting **Material preset (ZIP)** in the export dialog; a terrain output's available maps depend on the material data supplied to it.
- **Tiles:** use **Four-Tile Composition Workshop** and **Continuous Tile Export** for examples of composition and continuous tile workflows. Right-click Seamless Terrain Output, Seamless Terrain, Terrain Composer or World and choose Export. The package includes the final mosaic and individual tiles when the result contains a valid multi-tile layout. Seamless tiles share a border; Composer and World tiles do not. Check actual output resolution and manifest.

ZIP exports contain a `manifest.json` describing the category, asset type and exported files. Do not confuse an exported terrain raster with an editable HANNES project. Save the project separately.

## 6. Save and transfer

HANNES 1.9.4 Stable opens format 3 projects, including files from previews R7 through R9 as well as HANNES 1.5.0, its release candidates, 1.5.1, 1.5.2, 1.5.3, 1.5.4, 1.5.5, 1.5.6, 1.6.0, 1.7.0, 1.7.1, 1.8.0, 1.9.0, 1.9.1, 1.9.2 and 1.9.3. Older files and earlier recovery sessions remain separate. Use the original build to open an older file.

### Snapshots and comparison

Start with Emerald Valley. Capture a snapshot, change one Noise setting, then capture another. Save and reopen the project. Compare the previews and restore each version. Exporting one version creates a standalone project. Deleting other snapshots does not affect it.

JSON files, portable ZIPs and local recovery use the same compact project data. Repeated nodes in the same position in the node list, layout, connections, settings, embedded images and identical previews can share storage. Savings depend on what changed. The 32 MB meter measures the saved JSON, not memory use. Each restored snapshot is editable independently.

In **Project → HANNES Settings → Project → Snapshots**, choose the limit, replacement policy, warnings and preview settings. Try a limit of three. Capture three named states and protect the first. Create a fourth. With Ask, the confirmation names the oldest unprotected state. Cancel keeps all three. Replace oldest skips the confirmation. Stop creating blocks capture at the limit. No policy removes protected states or discards extra states to fit a large file. Lowering the limit keeps the current list. If the count exceeds the new limit, free slots or raise it before creating another snapshot.

Choose Clean up to select several unprotected snapshots. Review the selection before confirming deletion. Export saves one state as an independent project with no snapshot list. Projects with referenced Library assets use a portable ZIP. Restore keeps the current snapshot rules and project resolution. Save the project after changes.

The first meter shows slots in use (1–20 allowed). External Library files in portable archives are excluded from the JSON size meter. Warnings default to 80%. Turning off preview images affects future snapshots only. A snapshot without an image can still be restored or exported.

### Automatic recovery

Open **Project → HANNES Settings → Project → Recovery** to inspect or restore drafts. Automatic recovery is enabled by default. After an edit the browser writes the active project and its snapshots to IndexedDB at the selected interval. Choose 1, 5, 15, 30 or 60 seconds. Hiding the tab also triggers a pending save. Choose 1, 3, 5 or 10 sessions. Each session keeps its latest state. Defaults are 1 second and 3 sessions. Reopening a draft resets undo history. Disabling recovery keeps existing copies until you delete them. Changes still in progress at shutdown can be lost. Project size limits, browser quotas, missing assets and clearing site data can prevent recovery. Save a file for lasting work.

### Project files

**Project → Save Project** downloads editable JSON or a portable ZIP when referenced Library assets are needed; **Open Project** loads either format. **Snapshots** lets you name and describe graph states for later comparison or recovery; snapshots are stored when you save the project. They are not a replacement for independent backups.

There is no separate portable-export action. The ZIP produced by Save Project includes referenced original assets and definitions; it does not automatically back up the entire Library. Earlier portable project ZIPs still open through Open Project. Keep original files and separate backups of custom nodes, presets and scripts. The portable importer supports stored ZIP packages up to 512 MiB. Legacy PBR assignments may need reassignment to record asset provenance.

Preferences and browser-local assets depend on the browser profile and URL (scheme, hostname and port). Changing from `localhost` to another hostname, switching ports or clearing site data can make saved settings and assets unavailable. Export important work before changing installation or browser profile.

Script Nodes run in a fresh QuickJS engine inside a worker. Browser APIs for network requests, local assets and recovery data are unavailable to scripts. WebAssembly must be allowed. Review the listed source before choosing **Run listed scripts**. Only approve code you trust.

Preview and node export share approvals for the same node and exact code while the project stays open. New nodes and unapproved source versions require a new decision when used. Changing a numeric control alone does not. Reopening the project clears approvals. If secure hashing is unavailable, approval applies to one run only.

Each script has a time budget of two seconds through 1024 × 1024 pixels. For larger inputs the budget scales with pixel count up to eight seconds at 2048 × 2048 and above. If a script times out, try a lower resolution or simplify the per-pixel calculation. Results from a previous script run are never substituted for a failed calculation.

## 7. Workspace and troubleshooting

The initial workspace is deliberately small: Graph left, 3D View above Properties on the right, and analysis panels hidden. Drag dividers to change the split. The **Float** icon (↗) detaches a panel; drag its title to move it and its edges to resize it. The **Dock** icon (↙) restores its docked position, or drag the Dock control to a highlighted dock zone. The **Expand** icon enlarges a panel; the **Restore** icon or Escape restores it. Hover over the icon for its action. **Workspace → Reset layout** restores the factory arrangement without resetting the project.

Open **Project → HANNES Settings** to adjust the UI scale (80%, 90%, 100%), performance cache budget and Hannes. Browser zoom should normally stay at 100%. Hannes starts visible and quiet, with walking and voice off. The Handbook is independent of these preferences.

**Performance and navigation.** The current terrain stays available when entering or leaving a node group, opening or closing a node preview, or switching comparison views. Only missing visible previews need additional work; recently visited groups retain their preview images within a bounded cache. Parameter edits still evaluate the affected graph using valid cached results where possible. The Graph header shows the current calculation activity.

Under **Settings → App → Performance**, **Cancel outdated calculations (experimental)** is an optional preference, disabled by default. When enabled, obsolete worker calculations yield between completed nodes or jobs, and the newest committed edit takes priority. A single synchronous operation cannot be interrupted mid-node. Cache eviction, actual dependency or resolution changes, local editor drafts and exports can still require calculation. The cache budget starts at 256 MiB and is not a cap on total browser memory.

| Symptom | Check |
| --- | --- |
| The app does not load | Serve the entire extracted folder via HTTP; do not open index.html directly. Check that the server is running, the port is free and the browser supports WebGL. Use the optional Windows launcher only if you do not already have a server. |
| No terrain in the preview | Check that the graph has a connected terrain output and that the correct output is selected. Verify required ports in the Handbook. |
| A panel is too narrow or missing | Resize, expand or enable it from Workspace. Reset layout if necessary. |
| A material edit is not visible | Apply the Material Studio draft; check that the material is connected to the appropriate output and that the preview material mode is suitable. |
| A project is missing textures | Use the original browser origin or import a portable project containing the referenced assets. |
| Evaluation is slow | Reduce the working resolution or simulation iterations, use the Performance monitor, and increase resolution only for final output. The cache budget is not a limit on all application memory. |

## Keep learning

The built-in templates and the searchable Node Handbook are the main reference and practice collection. This guide is intentionally not an exhaustive manual for every node, export format or simulation algorithm. Use the Handbook's related examples to learn one new capability at a time.

See also [MIT License](../LICENSE) and [Third-party notices](../THIRD-PARTY-NOTICES.md).

## Optional terrain cutaway

In **3D View**, enable **Cutaway** beside Auto-rotate to display four closed side walls and a bottom under the active planar terrain. The colored strata are illustrative, not geological simulation results. The block follows the surface edge, Height slider and rotation. Disable Cutaway to return to the original surface. It starts off in each session and is unavailable for spherical, empty, degenerate or flat Field Painter mask/material-weight previews. Sculpting continues to target the original surface. No graph, material, project or exported data is modified.


### Game Design placement tools

Connect a heightmap to Exclusion Zone, Bridge Anchors or Settlement, select the node, then use its placement button in 3D View. No Terrain Output is required during editing. Click to place points, drag existing points, or edit and remove them in Properties. Polygon regions automatically close at three points; use the midpoint + handles to insert vertices.

- **Exclusion Zone** produces an exclusion mask (white inside) and its inverse. Neither output changes your terrain. These are data masks for downstream nodes or external consumers, not automatic object deletion.
- **Bridge Anchors** requires exactly two points. Width is across the bridge, length along it. Same height levels both pads to the higher endpoint; Follow terrain uses separate heights. If the span is too short for the pads and transitions, it is left unchanged. Bridge geometry is outside this node's scope.
- **Settlement** places up to the requested count of non-overlapping rectangular building sites in the region. Increase the area, reduce size/spacing or adjust the slope limit if fewer sites fit. Match Height / terrain span to final terrain proportions (40 m relief across 100 m is 40%). The seed is reproducible. Properties reports the number of sites placed, including when not editing in 3D. New Settlement nodes default to a 30° slope limit; saved parameter values are preserved. Buildings and roads are not generated.

Use Mask resolution to size the masks independently. Terrain outputs retain the input resolution.

### Optional HANNES Game node visibility

Install the optional [HANNES Game module](https://github.com/FrankysDevCorner/HANNES-Game/releases) as `HANNES-Studio/game/` and start Studio with its local launcher. **Project → HANNES Settings → Game → Enable HANNES Game** controls Water Body, Vegetation, Player Spawn and Asset Anchors in creation menus and the Play World controls. With no module, these are hidden automatically. The per-project choice is saved with the project. General terrain-shaping nodes and existing graphs remain available and unchanged.

### Starting Play World

Choose **Play World** in the **3D View** header to start the active terrain. The label stays visible on narrow panels. Hover over the button to see the output name. The game controls appear when HANNES Game is installed and enabled.

- If the graph has no output, click **Add Terrain Output**. Connect the terrain to its **Heightmap** input. **Show node** selects the output and brings it into view. Inside a group, choose **Back to graph** first.
- With several outputs, select the one you want in **Output** or click its node. Studio prefers a connected Terrain Output for the initial preview. Your explicit selection takes priority.
- If the selected output cannot play, the message under the toolbar explains what to change. **Use** followed by an output name switches the preview. **Choose output** takes you to the existing list. Click **Play World** when the desired preview is ready.
- Play World requires a single terrain. Use a regular Terrain Output instead of Seamless Terrain Output. Bake any connected Script Nodes first.

Only **Add Terrain Output** inserts a node. Undo removes it. Selecting an output never edits your connections or starts a session automatically.

In Game 0.88.0, **Play** starts Free Play. Press **Esc** for the menu. **Map Size & Height** opens directly. **Edit World** groups **Assets & Vegetation** (F2), **Environment** (F4) and **Audio** (F5). Use F3 for Game Modes.

When Game relocates the automatic start to walkable ground, it can turn the player toward a clearer view across the terrain. Use a placed **Player Spawn** to keep a specific direction. Older saved worlds keep their previous heading.

### Terrain dimensions

- **Heightmap resolution (px)** and **Tile resolution (px)** in World Studio control sampling detail.
- **HANNES Settings → Game → Terrain size (m)** sets the physical scale for Play World and Game Source. Doubling the size also doubles the elevation range.
- **Terrain height (%)** adjusts that elevation range alone. The 3D View slider and the Game settings field share one project value from 20% to 200% in steps of 10%. Older projects without this field open at 100%.

Game R58 shows the applied dimensions and chunk count during Play World. Relief is the difference between the highest and lowest terrain points. In Free Play, choose **Esc → Map Size & Height** to enlarge the footprint and adjust relief independently. In Game, 100% refers to the terrain as imported.

Changing the source can select different local settings in Game. Studio can flag a changed import when you replay the same named output in the open graph. Save Game World… before changing the source to keep an editable copy with your choices. Settings are never copied automatically between different world keys.

### Terrain textures

Open **Project → HANNES Settings → Game → Texture resolution**. The project choice applies to Play World and starts the Game Source dialog. The separate Godot Terrain (.glb) dialog offers the same choices for a single export.

- **Shared texture** keeps one set of maps for the entire terrain. Start here for quick previews.
- **Auto** bakes separate maps for each chunk. It chooses the largest supported resolution that fits the pixel and image limits. Changing the mesh layout updates the suggested resolution.
- **Fixed sizes** keep your choice. When a saved value is too large, choose Auto or a smaller size. Studio will never reduce a fixed size silently.

For example, an 8 × 8 grid with three surface maps uses 512 px per chunk in Auto. A 16 × 16 grid uses 256 px per chunk. More chunks do not automatically add texture detail. With no material or surface maps there is nothing to bake. A raster image cannot gain detail beyond its source.

Auto uses the actual mesh at export, including smaller low-poly layouts. Without a matching preview, the dialog estimates the size for three maps. File size and available memory can still limit exports. If the file is too large, try a lower fixed size or Shared texture.

Projects saved with Auto need Studio R23 or newer. To keep a copy for R22, choose Shared texture or a fixed size before saving that copy.

### Keeping changes from Game

Keep your Studio graph and editable Game World separately. **Apply** updates the running world. Use **Project → Open Game World…** to reopen a downloaded world. The selected mission starts fresh.

| Goal | Action | Example for a world named Nebeltal |
| --- | --- | --- |
| Keep the graph | Save Project | Nebeltal-Studio.json or Nebeltal-Studio.zip |
| Use the terrain mesh | Godot Terrain (.glb) | Terrain model |
| Transfer terrain and placement data | Game Source (.world.zip) | Nebeltal.world.zip |
| Update the current world | Apply | No download |
| Edit this world again | Save Game World… | Nebeltal.hannesworld |
| Develop a standalone game | Export Godot Project… | Nebeltal-Godot.zip |

Before returning to Studio, apply or discard any editor draft. When the world has changed you can stay, leave without saving, or download a Game World. A download request leaves the game open. Check that the file arrived before closing the game.

### Player start in HANNES Game

Connect a terrain to **Player Spawn**, then its Terrain output to a Terrain Output. In the 3D View, choose **Place spawn** (arrow icon), click the terrain to set the start, then drag the marker to move it or the arrow to change facing. Clicking elsewhere also moves the marker; dragging empty space still orbits the view. Choose the same toolbar button (Done) when finished. Top view is useful for precise placement.

Properties contain **Spawn placed**, Position X/Y and Facing (°). Uncheck Spawn placed to return to the automatic start. The node never changes the terrain or resolution. One authored start per Terrain Output is supported. Game checks the final walkable surface and can move a start that is obstructed or unsuitable; no automatic building/terrain adjustment is made. World ZIP and Play World use the same existing version-2 spawn fields. When Game nodes are hidden, this node is hidden from creation menus but existing nodes still work.

### Asset Anchors (Game R16)

Connect **Asset Anchors** between terrain and Terrain Output. Choose the cube icon **Edit anchors** in 3D View. Click to place, click a numbered anchor to select, drag it to move, drag its arrow to change heading, or right-click to remove. Properties allow position, rotation and uniform scale (0.25–4). Click the toolbar button again to finish. Studio neither stores model choices for new anchors nor imports GLB game assets. In Free Play, open Assets & Vegetation (F2), choose an anchor, select a model and choose Apply. Use Save Game World… to keep a portable copy of those choices.

Older R12 built-in marker IDs do not affect R16 export. A project containing an R13–R15 embedded GLB pool is not automatically converted; retain the original in R15.
