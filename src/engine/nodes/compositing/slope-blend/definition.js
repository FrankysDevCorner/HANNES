// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, generator: false },
  "type": "slope-blend",
  "label": "Slope Blend",
  "category": "Compositing",
  "description": "Blend B into A on steeper slopes of A.",
  "inputs": [
    {
      "id": "a",
      "label": "Field A",
      "type": "heightmap"
    },
    {
      "id": "b",
      "label": "Field B",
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
      "id": "slopeStrength",
      "label": "Slope sensitivity",
      "type": "number",
      "default": 8,
      "min": 0,
      "max": 100
    },
    {
      "id": "threshold",
      "label": "Threshold",
      "type": "number",
      "default": 0.3,
      "min": 0,
      "max": 1
    },
    {
      "id": "softness",
      "label": "Soft edge",
      "type": "number",
      "default": 0.2,
      "min": 0.0001,
      "max": 1
    }
  ]
};
