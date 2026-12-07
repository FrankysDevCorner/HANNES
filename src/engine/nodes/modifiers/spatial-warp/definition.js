// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "spatial-warp",
  "label": "Noise Warp",
  "description": "Distort terrain coordinates using deterministic noise.",
  "category": "Modifiers",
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
      "id": "amount",
      "label": "Amount",
      "type": "number",
      "default": 0.1,
      "min": 0,
      "max": 1,
      "step": 0.01
    },
    {
      "id": "frequency",
      "label": "Frequency",
      "type": "number",
      "default": 4,
      "min": 0.1,
      "max": 64,
      "step": 0.01
    },
    {
      "id": "seed",
      "label": "Seed",
      "type": "integer",
      "default": 42,
      "min": 0,
      "max": 2147483647
    },
    {
      "id": "boundary",
      "label": "Boundary",
      "type": "enum",
      "default": "Clamp",
      "options": [
        "Clamp",
        "Repeat",
        "Mirror"
      ]
    }
  ]
};
