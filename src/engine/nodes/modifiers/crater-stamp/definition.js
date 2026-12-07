// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "crater-stamp",
  "label": "Crater Stamp",
  "category": "Modifiers",
  "description": "Stamp a crater onto an existing terrain.",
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
      "id": "x",
      "label": "Position X",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "y",
      "label": "Position Y",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "radius",
      "label": "Radius",
      "type": "number",
      "default": 0.18,
      "min": 0.01,
      "max": 1
    },
    {
      "id": "depth",
      "label": "Depth",
      "type": "number",
      "default": 0.2,
      "min": 0,
      "max": 1
    },
    {
      "id": "rimHeight",
      "label": "Rim height",
      "type": "number",
      "default": 0.06,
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
