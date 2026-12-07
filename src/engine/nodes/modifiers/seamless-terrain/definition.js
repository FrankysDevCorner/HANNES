// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: false, status: "special", generator: false },
  "type": "seamless-terrain",
  "label": "Seamless Terrain",
  "category": "Modifiers",
  "description": "Expand upstream heightmaps into a terrain grid. Continuous mode evaluates the whole terrain once, so tiles join without seams; feature density grows with the grid.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
    }
  ],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
    }
  ],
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
