export const materialsNotes = {
    "height-material-layers": {
        "overview": "Assign color, textures or Library PBR Sets to elevation-based material layers. Height values are not modified. Required input: Heightmap (heightmap). Output: Textured terrain (heightmap).",
        "example": "Connect a compatible source to Heightmap → Height Material Layers → inspect Textured terrain in a downstream preview.",
        "tips": "Use Choose PBR Set on any layer to load its available PBR maps from Library → Assets. Or leave it unassigned and use the layer's color or texture. Adjust elevations while comparing previews."
    },
    "pbr-material-layers": {
        "overview": "Assign one Library PBR Set to each elevation layer. The node uses each set's Albedo, Normal, Roughness, Height, AO and Metallic maps where available. Height values are not modified. Required input: Heightmap (heightmap). Outputs: PBR terrain (heightmap), Material data (material).",
        "example": "Connect a heightmap to PBR Material Layers, choose a PBR Set for the layer, then inspect PBR terrain in the preview or connect Material data to Material Apply.",
        "tips": "Start with the single PBR layer. Add another only when the terrain needs a second elevation band. PBR Sets are selected from Library → Assets."
    },
    "procedural-material-distribution": {
        "overview": "Expert materials: height-based layers plus slope, river and noise influences. Optional masks must match terrain resolution. Height values stay unchanged. Required input: Heightmap (heightmap). Optional inputs: Slope mask (optional) (heightmap), River mask (optional) (heightmap), Variation mask (optional) (heightmap). Output: Material terrain (heightmap).",
        "example": "Connect a compatible source to Heightmap → Procedural Material Distribution → inspect Material terrain in a downstream preview.",
        "tips": "Start with the default settings and adjust Slope sensitivity one at a time while comparing previews. Slope mask (optional) and River mask (optional) and Variation mask (optional) are optional; compare behavior with and without the connection."
    },
    "material-extract": {
        "overview": "Extract material layers and distribution masks from a textured terrain as a reusable material data stream. Required input: Textured terrain (heightmap). Output: Material data (material).",
        "example": "Connect a compatible source to Textured terrain → Material Extract → inspect Material data in a downstream preview.",
        "tips": "Start with the default settings and compare the result with the upstream source, where applicable."
    },
    "material-apply": {
        "overview": "Apply material data from another node or group to a heightmap without changing its geometry. Required inputs: Heightmap (heightmap), Material data (material). Output: Textured terrain (heightmap).",
        "example": "Connect compatible sources to Heightmap and Material data → Material Apply. Inspect Textured terrain in the node preview.",
        "tips": "Start with the default settings and compare the result with the upstream source, where applicable."
    },
    "texture-projection": {
        "overview": "Advanced projection controls for the source image color created by Image to Heightmap. This does not affect textures assigned to material layers or PBR Sets. Required input: Textured terrain (heightmap). Output: Projected terrain (heightmap).",
        "example": "Image to Heightmap → Source Image Projection → inspect the result in a downstream preview.",
        "tips": "Start with the default settings and adjust Offset X, Offset Y, Texture scale, Rotation (degrees) one at a time while comparing previews."
    },
    "material-merge": {
        "overview": "Advanced node for blending two material data streams or two PBR Material bundles. The optional mask can use linear, smooth or hard transitions and can be inverted. Required inputs: Material A (material), Material B (material). Optional input: Blend mask (optional) (heightmap). Output: Merged materials (material).",
        "example": "Connect compatible sources to Material A and Material B → Material Merge. Inspect Merged materials in the node preview.",
        "tips": "Start with the default settings and adjust Material B blend one at a time while comparing previews. Blend mask (optional) is optional; compare behavior with and without the connection."
    },
    "pbr-material": {
        "overview": "Bundle optional Albedo, Normal, Bump and Roughness maps into one material connection. Optional inputs: Albedo / Textured Terrain (heightmap), Normal Map (heightmap), Bump Map (heightmap), Roughness Map (heightmap). Output: PBR Material (material).",
        "example": "Connect a compatible source to Albedo / Textured Terrain → PBR Material → inspect PBR Material in a downstream preview.",
        "tips": "Start with the default settings and compare the result with the upstream source, where applicable. Albedo / Textured Terrain and Normal Map and Bump Map and Roughness Map are optional; compare behavior with and without the connection."
    },
    "material-definition": {
        "overview": "Defines a uniform material on an incoming heightmap. Both outputs inherit its resolution. Geometry is unchanged.",
        "example": "Noise → Material Definition → Terrain Output (Simple); optionally connect Material data to Material Apply.",
        "tips": "Base color and roughness use existing material layers. Normal strength has no visible effect without a normal map. Metallic is rendered in PBR and Material Layers modes and exported in the material bundle."
    },
    "material-blend": {
        "overview": "Legacy node retained for saved projects. New graphs should use Material Merge, which also handles PBR bundles and includes mask transition controls.",
        "example": "For new work: Material A and Material B → Material Merge.",
        "tips": "Material Blend is hidden from the new node palette. Existing projects can continue to use it.",
        "parameterNotes": {
            "strength": "Scales the contribution of B.",
            "mode": "Linear, smoothstep, or hard threshold.",
            "threshold": "Cutoff for Hard mode.",
            "invert": "Reverse the mask before shaping."
        }
    },
    "advanced-biome-designer": {
        "overview": "Combine a base distribution material and up to three masked biome materials. Heightmap determines resolution.",
        "example": "Noise → Material Definition (base and biome) → Advanced Biome Designer → Terrain Output (Simple). Connect the same Noise to Heightmap and a mask to Biome 1 mask.",
        "tips": "Priority gives later slots precedence. Normalized shares overlapping weights. Unconnected masks cover the whole terrain. Use external masks for height, slope, temperature or moisture."
    },
};
