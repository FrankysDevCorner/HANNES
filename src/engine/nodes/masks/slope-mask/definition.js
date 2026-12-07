// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "slope-mask",
  "label": "Slope Mask",
  "category": "Masks",
  "description": "Select a slope interval with soft edges; reverse start and end to select its complement.",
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
      "id": "strength",
      "label": "Slope sensitivity",
      "type": "number",
      "default": 4,
      "min": 0,
      "max": 100
    },
    {
      "id": "low",
      "label": "Slope start",
      "type": "number",
      "default": 0.25,
      "min": 0,
      "max": 1
    },
    {
      "id": "high",
      "label": "Slope end",
      "type": "number",
      "default": 0.75,
      "min": 0,
      "max": 1
    },
    {
      "id": "feather",
      "label": "Soft edge",
      "type": "number",
      "default": 0.05,
      "min": 0,
      "max": 1
    }
  ]
};
