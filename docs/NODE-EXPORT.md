# Node output export — HANNES 1.10.0

Right-click a node and choose **Export**. The common dialog offers an **Export type** selector with only the modes supported by the node. **All outputs (ZIP)** evaluates all available declared ports in one ZIP. A node with no produced data cannot be exported; optional missing ports are recorded as `no-data`. Terrain Output offers **Terrain maps (ZIP)**, Terrain Output (Simple) offers **Heightmap / color texture**, and Seamless Terrain Output defaults to **All outputs (ZIP)** for its mosaic and tiles. All terrain outputs also offer **Godot Terrain (.glb)**. Height Material Layers and PBR Material Layers additionally offer **Material preset (ZIP)** for the Library-compatible preset workflow.

**Godot Terrain (.glb)** starts with the project terrain size in metres. A different size here applies to this export only. The terrain height percentage is shared with 3D View and saved with the project. [See terrain dimensions](USER-GUIDE.md#terrain-dimensions).

**Texture resolution** defaults to **Shared texture** for Godot Terrain. Select **Auto** to choose a per-chunk resolution based on the mesh and surface maps. A fixed value stays fixed. [Learn how Auto chooses a size](USER-GUIDE.md#terrain-textures).

## Package contents

- `manifest.json`: source node, port status, file paths, encoding, dimensions, tile layout and warnings. Paths begin with the numbered port ID; files are not interchangeable between ports.
- `result.json` per port: the evaluated result structure, with typed arrays replaced by references to binary files. Array type, length and little-endian byte order are recorded. Original arrays are not normalized. Rows are top-to-bottom, row-major. Non-finite JSON numbers are represented explicitly.
- Scalar fields (including heightmaps and masks): PNG16 grayscale (0–1, clamped), plus original sample data (normally IEEE 754 Float32 little-endian `.f32`). Use the binary file for signed or out-of-range values and exact precision. PNG16 is quantized, not float-lossless.
- Vector fields: original X/Y arrays, magnitude PNG16 and RGBA8 visualization (R signed X, G signed Y, B magnitude, normalized by the recorded peak magnitude). Preview images are not the original vector data.
- Material layers: layer definitions, original evaluated weights, 16-bit masks, RGBA splatmaps with layer-index mapping, embedded original texture images when present. If an elevation-based raster lacks matching weights, the exporter derives them from the layer definitions and elevation and records this in the manifest. PBR bundles include the actual generated maps and layer definitions where present. This is not a target-engine shader or a new triplanar bake.
- Color and surface maps: original byte RGBA PNGs for available source color, map previews (including contours), normal, bump, roughness and PBR maps. Their dimensions may differ from the heightmap. No map is invented when a node does not produce it.
- Terrain tiles: final mosaic PNG16 and raw data, plus individual PNG16 tiles if a valid multi-tile layout is present. Seamless tiles repeat their shared boundary sample; World and Terrain Composer tiles use non-overlapping crops. Tiles use zero-based row/column in the manifest and one-based names. The full original numeric mosaic can be used to recover exact tile samples.

## Limits and safety

The direct ZIP is an output-data package, not an editable project or a Library material preset. Save the project separately. The stored ZIP has a 512 MiB payload budget; reduce resolution or grid size if necessary. Large outputs may require substantially more temporary memory. A dedicated module worker handles ordinary direct exports; Script Nodes use the existing explicit permission and script-worker path. Multi-tile seamless graphs containing Script Nodes are not supported by this direct exporter; bake the script result to a heightmap first. Disabled reroutes and bypassed generators may have no output. The package records unavailable optional channels rather than fabricating them.

The built-in node types currently expose raster, material and vector results; there are no mesh-output or CSV-analysis-output node types in this registry. The 3D viewer mesh and independent Analysis Panels are not node outputs. Existing project/asset export dialogs are separate features.

## Verification



## Export for Godot

Right-click a Terrain Output, choose **Export**, then select **Godot Terrain (.glb)** under **Export type**. Choose a filename, terrain width in meters (the terrain footprint is square), the mesh layout, and whether to generate static collision. The current preview height amplitude and low-poly mesh resolution are respected. Copy the resulting `.glb` into your Godot project and instantiate the imported scene. Godot's native glTF importer handles the mesh and embedded textures; the optional `-col` suffix requests static collision. No plugin is required.

**Mesh layout:** Single mesh (default) retains the original export. Choose a 2 × 2, 4 × 4, 8 × 8 or 16 × 16 grid to export 4, 16, 64 or 256 independently culled and LOD-ready meshes in the same GLB. The mesh geometry and global normals are preserved. Shared texture mode preserves global UVs and the shared embedded material. Optional per-chunk textures bake separate materials and use padded local UVs; see [terrain textures](USER-GUIDE.md#terrain-textures). Very small or low-poly meshes use fewer chunks to avoid empty geometry. Godot can simplify each mesh independently when **Generate LODs** is enabled at import; verify LOD transitions for visible seams on your terrain. More chunks can increase draw calls when everything is visible. Static collision is generated per chunk, but retains all source triangles; this is not collision simplification or streaming.

The mesh geometry is still capped at 1024 × 1024 cells (or fewer for smaller/low-poly terrains), independently of the input heightmap and texture sizes. For a 4096² heightmap, 8 × 8 yields 128 × 128 mesh cells per chunk; 16 × 16 yields 64 × 64. Both retain the same 2,097,152 triangles. Finer chunks offer more culling granularity, but more draw calls or collision objects can cost performance. Compare on your target hardware.

This exports static planar geometry, not a terrain editing plugin, spherical planet, or scalar mask. Connected albedo, normal and roughness maps and material-layer metallic values are supported; standalone bump maps, cutaway geometry and preview-only lighting are not exported. The mesh is capped at 1024 segments per axis. Single-mesh import and scene placement were manually verified in Godot 4.7.2 stable. Single and chunked exports were also verified in Godot 4.8 stable headlessly: embedded textures, generated LODs, optional static collision nodes and collision triangle counts. Check visual LOD transitions and runtime behavior in your installed Godot version.

![Exported HANNES terrain in Godot](screenshots/godot-terrain.webp)
