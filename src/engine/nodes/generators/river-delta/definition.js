export const definition = {
  native: { category: "B", implemented: true, generator: true },
  "type": "river-delta",
  "label": "River Delta",
  "category": "Generators",
  "description": "Generate a low sediment plain with branching distributaries.",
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
      "id": "branches",
      "label": "Branch count",
      "type": "integer",
      "default": 5,
      "min": 1,
      "max": 16
    },
    {
      "id": "width",
      "label": "Channel width",
      "type": "number",
      "default": 0.018,
      "min": 0.002,
      "max": 0.12
    },
    {
      "id": "depth",
      "label": "Channel depth",
      "type": "number",
      "default": 0.22,
      "min": 0,
      "max": 1
    },
    {
      "id": "spread",
      "label": "Delta spread",
      "type": "number",
      "default": 0.85,
      "min": 0.1,
      "max": 1
    },
    {
      "id": "meander",
      "label": "Meandering",
      "type": "number",
      "default": 0.35,
      "min": 0,
      "max": 1
    }
  ]
};
