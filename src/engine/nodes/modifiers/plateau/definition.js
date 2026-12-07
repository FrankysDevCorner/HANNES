// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "plateau",
  "label": "Plateau",
  "category": "Modifiers",
  "description": "Flatten a selected elevation band.",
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
      "label": "Terrain",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "level",
      "label": "Target height",
      "type": "number",
      "default": 0.65,
      "min": 0,
      "max": 1
    },
    {
      "id": "range",
      "label": "Height range",
      "type": "number",
      "default": 0.25,
      "min": 0,
      "max": 1
    },
    {
      "id": "softness",
      "label": "Edge softness",
      "type": "number",
      "default": 0.3,
      "min": 0,
      "max": 1
    },
    {
      "id": "strength",
      "label": "Strength",
      "type": "number",
      "default": 1,
      "min": 0,
      "max": 1
    }
  ]
};
