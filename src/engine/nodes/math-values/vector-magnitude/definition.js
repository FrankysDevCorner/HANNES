// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  "type": "vector-magnitude",
  "label": "Vector Magnitude",
  "category": "Math & Values",
  "description": "Convert a vector field to a scalar heightmap: magnitude, X/Y components, angle, divergence, or curl. Signed values may need Normalize.",
  "inputs": [
    {
      "id": "vector",
      "label": "Vector Field",
      "type": "vector-field"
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
      "id": "component",
      "label": "Extract",
      "type": "enum",
      "default": "magnitude",
      "options": [
        "magnitude",
        "x",
        "y",
        "angle",
        "divergence",
        "curl"
      ]
    },
    {
      "id": "scale",
      "label": "Scale",
      "type": "number",
      "default": 1,
      "min": -1000,
      "max": 1000
    },
    {
      "id": "offset",
      "label": "Offset",
      "type": "number",
      "default": 0,
      "min": -1000,
      "max": 1000
    }
  ]
};
