// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  "type": "curl-field",
  "label": "Curl Field",
  "category": "Filters",
  "description": "Create a tangential flow field by rotating the scalar gradient 90 degrees.",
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
