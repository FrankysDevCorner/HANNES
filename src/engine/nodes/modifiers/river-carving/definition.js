// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "river-carving",
  "label": "River Carving (stylized)",
  "category": "Modifiers",
  "description": "Simple low-slope carving effect; not hydrological routing.",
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
      "id": "threshold",
      "label": "Slope threshold",
      "type": "number",
      "default": 0.3,
      "min": 0,
      "max": 1
    },
    {
      "id": "depth",
      "label": "Depth",
      "type": "number",
      "default": 0.2,
      "min": 0,
      "max": 1
    }
  ]
};
