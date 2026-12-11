export const outputNotes = {
    "multi-channel-output": {
        "overview": "Collect optional terrain, masks and water-flow channels for inspection and downstream processing. Right-click Export to package all available channels. Optional inputs: Heightmap (heightmap), River mask (heightmap), Sediment (heightmap), Erosion mask (heightmap), Water flow (vector-field). Outputs: Heightmap (heightmap), River mask (heightmap), Sediment (heightmap), Erosion mask (heightmap), Water flow (vector-field).",
        "example": "Connect a compatible Heightmap source → Multi-Channel Output. Inspect the resulting preview or export options.",
        "tips": "Start with the default settings and compare the result with the upstream source, where applicable. Heightmap and River mask and Sediment and Erosion mask and Water flow are optional; compare behavior with and without the connection."
    },
    "output": {
        "overview": "Terrain preview from Heightmap; optional material and map inputs define project export channels. Required input: Heightmap (heightmap). Optional inputs: Albedo (textured terrain) (heightmap), Normal (heightmap), Bump (heightmap), Roughness (heightmap). Outputs: none declared.",
        "example": "Connect a compatible Heightmap source → Terrain Output (Terrain). Inspect the resulting preview or export options.",
        "tips": "Start with the default settings and compare the result with the upstream source, where applicable. Albedo (textured terrain) and Normal and Bump and Roughness are optional; compare behavior with and without the connection."
    },
    "terrain-output-simple": {
        "overview": "Classic terrain output with a single Heightmap input. No PBR map inputs or material routing. Required input: Heightmap (heightmap). Outputs: none declared.",
        "example": "Connect a compatible Heightmap source → Terrain Output (Simple). Inspect the resulting preview or export options.",
        "tips": "Start with the default settings and compare the result with the upstream source, where applicable."
    },
    "terrain-output-material": {
        "overview": "Preview and export terrain using a Heightmap and a PBR Material bundle. Required input: Heightmap (heightmap). Optional input: PBR Material (material). Outputs: none declared.",
        "example": "Connect a compatible Heightmap source → Terrain Output (Material). Inspect the resulting preview or export options.",
        "tips": "Start with the default settings and compare the result with the upstream source, where applicable. PBR Material is optional; compare behavior with and without the connection."
    },
    "seamless-terrain-output": {
        "overview": "Generate and preview a square terrain tile grid from the upstream graph. Right-click Export to download the final mosaic and its tiles. Continuous mode evaluates the whole terrain once, so tiles join without seams; feature density grows with the grid (one tile's worth of features per cell). Blend Width and Interpolation then only affect Wrap Outer Edges. Required input: Heightmap (heightmap). Outputs: none declared.",
        "example": "Connect a compatible Heightmap source → Seamless Terrain Output. Inspect the resulting preview or export options.",
        "tips": "Start with the default settings and adjust Tile Grid Size, Tile Mode, Blend Width (%), Wrap Outer Edges one at a time while comparing previews."
    },
};
