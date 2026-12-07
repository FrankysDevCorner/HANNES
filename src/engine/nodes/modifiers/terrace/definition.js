// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "terrace",
  "label": "Terrace",
  "category": "Modifiers",
  "description": "Shape terrain into layered plateaus and geological steps, with adjustable blending and softened edges.",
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
      "label": "Terraced terrain",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "steps",
      "label": "Terrace levels",
      "type": "integer",
      "default": 8,
      "min": 2,
      "max": 128
    },
    {
      "id": "strength",
      "label": "Strength",
      "type": "number",
      "default": 1,
      "min": 0,
      "max": 1
    },
    {
      "id": "softness",
      "label": "Edge softness",
      "type": "number",
      "default": 0.15,
      "min": 0,
      "max": 1
    }
  ]
};
