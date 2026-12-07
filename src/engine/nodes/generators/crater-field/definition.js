// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "crater-field",
  "label": "Crater Field",
  "category": "Generators",
  "description": "Overlapping impact craters and raised rims.",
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
      "id": "seed",
      "label": "Seed",
      "type": "integer",
      "default": 42,
      "min": 0
    },
    {
      "id": "count",
      "label": "Crater count",
      "type": "integer",
      "default": 24,
      "min": 1,
      "max": 500
    },
    {
      "id": "radius",
      "label": "Radius",
      "type": "number",
      "default": 0.065,
      "min": 0.001,
      "max": 0.5
    },
    {
      "id": "variation",
      "label": "Size variation",
      "type": "number",
      "default": 0.65,
      "min": 0,
      "max": 1
    },
    {
      "id": "rim",
      "label": "Rim height",
      "type": "number",
      "default": 0.22,
      "min": 0,
      "max": 1
    },
    {
      "id": "depth",
      "label": "Depth",
      "type": "number",
      "default": 0.7,
      "min": 0,
      "max": 1
    }
  ]
};
