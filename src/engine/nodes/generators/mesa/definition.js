export const definition = {
  native: { category: "B", implemented: true, generator: true },
  "type": "mesa",
  "label": "Mesa Generator",
  "category": "Generators",
  "description": "Generate flat-topped mesas with steep cliffs and irregular foothills.",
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
      "min": 0,
      "max": 2147483647
    },
    {
      "id": "count",
      "label": "Formation count",
      "type": "integer",
      "default": 3,
      "min": 1,
      "max": 16
    },
    {
      "id": "height",
      "label": "Plateau height",
      "type": "number",
      "default": 0.85,
      "min": 0,
      "max": 1
    },
    {
      "id": "radius",
      "label": "Formation radius",
      "type": "number",
      "default": 0.32,
      "min": 0.02,
      "max": 1
    },
    {
      "id": "plateau",
      "label": "Plateau width",
      "type": "number",
      "default": 0.48,
      "min": 0,
      "max": 0.95
    },
    {
      "id": "steepness",
      "label": "Cliff steepness",
      "type": "number",
      "default": 0.7,
      "min": 0,
      "max": 1
    },
    {
      "id": "irregularity",
      "label": "Irregularity",
      "type": "number",
      "default": 0.35,
      "min": 0,
      "max": 1
    }
  ]
};
