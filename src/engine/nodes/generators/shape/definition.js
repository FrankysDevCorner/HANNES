// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "shape",
  "label": "Shape Generator",
  "category": "Generators",
  "description": "Soft circle, rectangle, or diamond masks.",
  "inputs": [],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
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
      "id": "shape",
      "label": "Shape",
      "type": "enum",
      "options": [
        "circle",
        "rectangle",
        "diamond"
      ],
      "default": "circle"
    },
    {
      "id": "centerX",
      "label": "Center X",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "centerY",
      "label": "Center Y",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "size",
      "label": "Size",
      "type": "number",
      "default": 0.3,
      "min": 0,
      "max": 1
    },
    {
      "id": "softness",
      "label": "Softness",
      "type": "number",
      "default": 0.04,
      "min": 0.0001,
      "max": 1
    }
  ]
};
