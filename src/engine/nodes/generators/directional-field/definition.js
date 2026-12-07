// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "B", implemented: true, status: "native", generator: true },
  "type": "directional-field",
  "label": "Directional Field",
  "category": "Generators",
  "description": "Generate a constant 2D direction field. Angle in degrees.",
  "inputs": [],
  "outputs": [
    {
      "id": "vector",
      "label": "Vector Field",
      "type": "vector-field"
    }
  ],
  "parameters": [
    {
      "id": "resolution",
      "label": "Resolution",
      "type": "integer",
      "default": 256,
      "min": 2,
      "max": 4096
    },
    {
      "id": "angle",
      "label": "Angle (degrees)",
      "type": "number",
      "default": 0,
      "min": -360,
      "max": 360
    },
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
