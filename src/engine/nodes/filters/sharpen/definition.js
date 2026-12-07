// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "sharpen",
  "label": "Sharpen",
  "category": "Filters",
  "description": "Enhance terrain detail using unsharp masking.",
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
      "label": "Blur radius",
      "type": "integer",
      "default": 2,
      "min": 1,
      "max": 20
    },
    {
      "id": "amount",
      "label": "Amount",
      "type": "number",
      "default": 1.5,
      "min": 0,
      "max": 10
    }
  ]
};
