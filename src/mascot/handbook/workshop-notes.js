// Task-oriented notes verified against the operation definitions and implementations.
// These complement the existing reference rather than replacing registry metadata.
export const workshopNotes = {
    'contour-lines': {
        overview: 'Create a cartographic representation of elevation without modifying the source terrain. Contour lines are dark on a light background; elevation bands use a colored topographic palette. Both outputs are scalar fields with map-preview metadata.',
        example: 'Noise → Remap → Contour Lines. Keep Remap connected to Terrain Output (Simple); preview both Contour Lines outputs separately. Right-click Contour Lines to export its maps and 16-bit masks.',
        tips: 'Do not use the line mask as your final terrain unless you want stepped or line-shaped geometry. Heightmap to Layer Map is not required for contour generation.',
        parameterNotes: { levels: 'Number of equal intervals across the normalized elevation range. More levels produce closer lines.', thickness: 'Fraction of a contour interval occupied by the line on each side. Increase slightly if lines are hard to see at the current resolution.', offset: 'Moves the contour intervals along the elevation axis.' },
    },
    'heightmap-to-layer-map': {
        overview: 'Encode normalized elevation with the HANNES blue–green–yellow–brown–white hypsometric palette. The numeric height samples remain unchanged; the node attaches an RGB color image to the field.',
        example: 'Noise → Heightmap to Layer Map → Layer Map to Heightmap. Inspect the middle node as a color map and compare the last node with the original terrain.',
        tips: 'This is a continuous color encoding, not a contour-line generator or a material-weight map. The palette clamps colors to the 0–1 elevation range.'
    },
    'layer-map-to-heightmap': {
        overview: 'Recover normalized elevations by matching RGB colors to the nearest segment of the HANNES hypsometric palette. Requires color-image metadata from a compatible Layer Map.',
        example: 'Use Hypsometric Round Trip and compare the source and decoded nodes in Before / After.',
        tips: 'A plain grayscale heightmap is not a valid color-map input. RGB quantization can introduce small differences; arbitrary color palettes cannot be decoded reliably.'
    },
    'biome-designer': {
        overview: 'Assign up to eight surface regions using explicitly connected masks. The terrain output preserves the height values and carries surface layers and weights. Each biome output exposes its effective mask.',
        example: 'Connect terrain to Height, a low-elevation Height Band Mask to Biome 1, and a high-elevation mask to Biome 3. Double-click Biome Designer to configure surfaces in Biome Studio.',
        tips: 'Unconnected masks have no coverage. Later biome slots win overlaps; uncovered pixels retain the incoming or base surface. The mask and terrain resolutions must match. Climate labels do not automatically generate masks.',
        parameterNotes: { biomes: 'Biome definitions edited in Biome Studio, including names, colors and surface settings.', softness: 'Stored transition setting; connected mask values directly determine coverage.' }
    },
    'biome-material-blend': {
        overview: 'Combine a base terrain and a material-bearing terrain within a scalar biome mask. This is a heightmap-to-heightmap material workflow, not a material-port mixer.',
        example: 'Connect Noise to Base terrain and Height Material Layers to Material terrain. Feed a Height Band Mask into Biome mask. Chain another Biome Material Blend for a second region.',
        tips: 'Use the same terrain and resolution on both branches. For typed distribution materials, use Material Blend or Advanced Biome Designer instead.'
    },
    'world': {
        overview: 'Assemble terrain tiles using source-node references in the independent World Studio. The World node exposes the assembled heightmap; it is not an ordinary four-input Terrain Composer.',
        example: 'Open World Studio, select a world resolution and grid, then assign terrain sources to tiles. Use the existing Continental Crossroads template as a reference for a populated world.',
        tips: 'An empty layout produces a flat world. The world resolution divided by the grid size must be at least 32 pixels per tile. Larger worlds can require substantially more memory.',
        parameterNotes: { worldResolution: 'Total world raster size in pixels.', worldGrid: 'Number of tiles along each axis.', worldBlend: 'Controls the transition width between tiles.', worldLayout: 'Serialized tile-to-source assignments, edited in World Studio.', worldStudioSettings: 'Saved World Studio settings.' }
    },
    'spline': {
        overview: 'Draw editable open or closed curves in normalized terrain coordinates. The profile mask describes coverage around the curves; the distance output stores normalized distance to the nearest curve.',
        example: 'Open Spline Corridor Workshop. Double-click Spline to edit the curve; blend the original terrain with a Plateau using the profile mask.',
        tips: 'An empty spline produces no profile coverage. Connect reference terrain to inherit its raster dimensions. Use the distance field for broader distance-based effects.',
        parameterNotes: { width: 'Full profile width relative to the terrain extent.', falloff: 'Controls how much of the profile width fades toward zero.', profile: 'Selects the cross-sectional mask shape.', interpolation: 'Linear connects control points directly; smooth uses curved interpolation.' }
    },
    'material-blend': {
        overview: 'Blend two distribution-material bundles. The optional scalar mask controls where Material B replaces Material A; the output is a material bundle, not terrain geometry.',
        example: 'Two Material Definition nodes → Material Blend A/B. Connect Slope Mask to Mask, then Material Blend → Material Apply on the original terrain.',
        tips: 'Both materials and the mask must have matching dimensions. Material Blend does not accept PBR Material bundles; use Material Merge for those. Use Material Apply to display the distribution on terrain.',
        parameterNotes: { strength: 'Scales the contribution of the second material.', mode: 'Linear uses the mask directly; Smooth applies a smoothstep curve; Hard thresholds the mask.', threshold: 'Cutoff for Hard mode.', invert: 'Reverses the mask before the blend curve.' }
    },
    'pbr-material-layers': {
        overview: 'Assign surface layers, optionally using Library PBR Sets, according to elevation. The heightmap output carries surface metadata and the material output contains distribution data.',
        example: 'Open PBR Elevation Layer Workshop. Inspect the colored layers, then assign your own Library PBR Sets in the layer editor. Use Material Extract or Material Apply to reuse the distribution.',
        tips: 'The built-in workshop uses colored fallback layers and requires no imported textures. This node returns distribution material, not the PBR Material map bundle used by Terrain Output (Material).'
    },
    'material-definition': {
        example: 'Branch one terrain into Grass and Rock Material Definition nodes, mix their material outputs with Material Blend, and apply the result to the original terrain.',
        tips: 'Changing the color or PBR properties does not change elevations. Use the material port for distribution workflows; the heightmap port carries the same terrain with material metadata.'
    },
    'material-extract': {
        example: 'Height Material Layers → Material Extract → Material Apply, with the original terrain connected to Material Apply Heightmap.',
        tips: 'The input must already contain material layers. A plain Noise heightmap cannot be extracted into a distribution material. Existing weight maps are retained when valid.'
    },
    'material-apply': {
        example: 'Connect the original heightmap and the material output from Material Blend. Inspect the result in Terrain Output (Simple).',
        tips: 'Requires distribution material and matching dimensions. It replaces surface metadata while preserving elevation; PBR Material map bundles are a different kind of material.'
    },
    'pbr-material': {
        overview: 'Package albedo surface metadata and generated normal, bump and roughness images into a typed PBR Material bundle.',
        example: 'Use PBR Map Production: branch terrain into Normal Map Generator, Bump Map Generator and Roughness Map Generator, connect the maps to PBR Material, then connect it to Terrain Output (Material).',
        tips: 'A normal or roughness input must carry the appropriate generated image metadata. The PBR bundle is not a distribution material for Material Apply.'
    },
    'terrain-output-material': {
        example: 'Connect the original terrain to Heightmap and the PBR Material node to Material. The output combines terrain geometry and PBR map metadata.',
        tips: 'The optional Material input expects a PBR Material bundle, not a distribution material from Material Blend or Material Definition. For those, use Material Apply before Terrain Output (Simple).'
    },
    'advanced-biome-designer': {
        example: 'Connect a meadow Material Definition as Base, a cliff material with a Slope Mask as Material 1 / Mask 1, and a snow material with a Height Band Mask as Material 2 / Mask 2.',
        tips: 'All distribution materials and masks must match terrain resolution. Priority mode gives later layers precedence; Normalized mode shares coverage when weights overlap. A mask without its matching material is invalid.'
    },
    'hydraulic-erosion': {
        overview: 'Simulate water-driven terrain changes and expose both net elevation changes and cumulative material movement. Water flow is a vector field, not a scalar mask.',
        example: 'Use Watershed Channel Workshop. Compare original and eroded terrain, inspect net erosion and net deposition, and connect sediment and water flow to Multi-Channel Output.',
        tips: 'Net erosion/deposition describe the final change relative to the source; gross channels track cumulative movement. Start with low resolution and moderate iterations before increasing cost.'
    },
    'terrain-ecosystem': {
        overview: 'Seasonal Erosion combines repeated hydraulic erosion, sediment deposition and optional thermal relaxation in stylized wet/dry cycles. It is not a physical climate model.',
        example: 'Use Seasonal Erosion Workshop. Compare the source and evolved terrain in Before / After; inspect cumulative erosion, deposition, final suspended sediment and flow.',
        tips: 'Cycles and iterations per cycle multiply simulation work. Increase them only after inspecting a small preview.'
    },
    'river-network': {
        example: 'Hydraulic Erosion → River Network. Connect River mask to a material distribution mask or Multi-Channel Output and inspect the Moisture and Accumulation outputs separately.',
        tips: 'The river mask is not the same as the flow vector or accumulation field. Use the eroded terrain output for geometry and the auxiliary outputs for analysis or materials.'
    },
    'multi-channel-output': {
        overview: 'Collect optional heightmap, river, sediment, erosion and vector flow channels into a single pass-through node for inspection and further processing.',
        example: 'Open Watershed Channel Workshop. Inspect its separate channels. Right-click Export for all available scalar and vector channels in one ZIP.',
        tips: 'Connect scalar masks to scalar ports and water flow to the vector port. Unconnected channels are optional. This node does not replace a main Terrain Output.'
    },
    'vector-warp': {
        example: 'Noise → Curl Field → Vector Warp (Vector). Connect Ridged Mountains to Heightmap, and branch Curl Field into Vector Magnitude to inspect the field strength.',
        tips: 'A vector field contains direction and magnitude; a scalar noise heightmap is not a valid vector input. Use a field generator or Gradient Field / Curl Field. Match resolutions when possible.'
    },
    'vector-magnitude': {
        example: 'Curl Field → Vector Magnitude. Preview the resulting scalar field while using the original vector output for Vector Warp.',
        tips: 'Magnitude discards direction. Use it for scalar diagnostics, not as a replacement for the original vector field.'
    },
    'terrain-aspect': {
        overview: 'Measure downslope direction as a normalized angle. In image coordinates, 0 is east, 0.25 south, 0.5 west and 0.75 north. A second output identifies flat pixels.',
        example: 'Open Terrain Diagnostics. Compare aspect, flatness, slope and curvature on the same terrain.',
        tips: 'Flat pixels have aspect 0 as well; use the flatness mask to distinguish them from east-facing slopes.'
    },
    'terrain-composer': {
        example: 'Open Four-Tile Composition Workshop. Four terrain sources feed the 2 × 2 tile grid; inspect the joined heightmap before and after Resample.',
        tips: 'Terrain Composer combines separate raster tiles. Continuous Seamless Terrain instead evaluates a procedural upstream graph across a larger continuous domain.'
    },
    'resolution-resample': {
        example: 'Terrain Composer → Resample. Compare nearest and bilinear interpolation at a smaller target resolution.',
        tips: 'Existing mode interpolates an already evaluated raster; native mode is limited to supported upstream graph paths. Upsampling cannot recover detail that was never present.'
    },
    'seamless-terrain-output': {
        overview: 'Generate a square terrain grid for preview. Continuous mode evaluates a shared domain; outer wrapping is separate. To export the continuous mosaic, use the Seamless Terrain modifier feeding Terrain Output (Simple).',
        example: 'Open Continuous Tile Export. Set Tile Grid Size to 2 and inspect the joins in 3D Preview. Right-click Export for the final mosaic and individual shared-border tiles.',
        tips: 'Continuous mode joins adjacent tiles by evaluating a shared domain. Wrapped outer edges are a separate option; a seamless internal join does not guarantee a repeating outer boundary.'
    },
};
