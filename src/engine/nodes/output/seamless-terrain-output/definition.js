// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
    native: { category: "C", implemented: false, status: "special", generator: false },
    "type": "seamless-terrain-output",
    "label": "Seamless Terrain Output",
    "category": "Output",
    "description": "Generate and preview a square terrain tile grid from the upstream graph. Right-click Export to download the final mosaic and its tiles. Continuous mode evaluates the whole terrain once, so tiles join without seams; feature density grows with the grid (one tile's worth of features per cell). Blend Width and Interpolation then only affect Wrap Outer Edges.",
    "inputs": [
        {
            "id": "heightmap",
            "label": "Heightmap",
            "type": "heightmap"
        }
    ],
    "outputs": [],
    "parameters": [
        {
            "id": "gridSize",
            "label": "Tile Grid Size",
            "type": "integer",
            "default": 1,
            "min": 1,
            "max": 16
        },
        {
            "id": "mode",
            "label": "Tile Mode",
            "type": "enum",
            "default": "Continuous",
            "options": [
                "Continuous",
                "Independent tiles (legacy)"
            ]
        },
        {
            "id": "blendWidth",
            "label": "Blend Width (%)",
            "type": "number",
            "default": 10,
            "min": 1,
            "max": 25
        },
        {
            "id": "wrapOuterEdges",
            "label": "Wrap Outer Edges",
            "type": "boolean",
            "default": false
        },
        {
            "id": "interpolation",
            "label": "Interpolation",
            "type": "enum",
            "default": "Adaptive (legacy)",
            "options": [
                "Adaptive (legacy)",
                "Hermite",
                "Poisson Blending",
                "Multi-Band Blending"
            ]
        }
    ]
};
