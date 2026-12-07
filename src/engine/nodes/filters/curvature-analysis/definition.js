// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "curvature-analysis",
  "label": "Curvature Analysis",
  "category": "Filters",
  "description": "Identify local ridges and valleys; signed output uses 0.5 for flat terrain.",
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
      "id": "radius",
      "label": "Sample radius (px)",
      "type": "integer",
      "default": 1,
      "min": 1,
      "max": 32
    },
    {
      "id": "strength",
      "label": "Strength",
      "type": "number",
      "default": 4,
      "min": 0,
      "max": 100
    },
    {
      "id": "mode",
      "label": "Output",
      "type": "enum",
      "options": [
        "signed",
        "ridges",
        "valleys"
      ],
      "default": "signed"
    }
  ]
};
