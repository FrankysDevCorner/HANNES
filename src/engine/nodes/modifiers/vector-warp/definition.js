// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  "type": "vector-warp",
  "label": "Vector Warp",
  "category": "Modifiers",
  "description": "Displace a heightmap using a 2D vector field and bilinear sampling.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
    },
    {
      "id": "vector",
      "label": "Vector Field",
      "type": "vector-field"
    }
  ],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Warped Heightmap",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "strength",
      "label": "Displacement (pixels)",
      "type": "number",
      "default": 20,
      "min": -1000,
      "max": 1000
    }
  ]
};
