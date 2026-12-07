// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  "type": "gradient-field",
  "label": "Gradient Field",
  "category": "Filters",
  "description": "Convert scalar-field slopes to 2D vectors.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Scalar Field",
      "type": "heightmap"
    }
  ],
  "outputs": [
    {
      "id": "vector",
      "label": "Vector Field",
      "type": "vector-field"
    }
  ],
  "parameters": [
    {
      "id": "strength",
      "label": "Strength",
      "type": "number",
      "default": 1,
      "min": 0,
      "max": 100
    }
  ]
};
