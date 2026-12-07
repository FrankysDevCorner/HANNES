export const definition = {
  native: { category: "B", implemented: true, generator: true },
  "type": "fjord",
  "label": "Fjord Generator",
  "category": "Generators",
  "description": "Carve branching glacial valleys into a mountain landscape.",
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
      "id": "seaLevel",
      "label": "Sea level",
      "type": "number",
      "default": 0.35,
      "min": -1,
      "max": 2
    },
    {
      "id": "depth",
      "label": "Fjord depth",
      "type": "number",
      "default": 0.28,
      "min": 0,
      "max": 1
    },
    {
      "id": "branches",
      "label": "Branch count",
      "type": "integer",
      "default": 3,
      "min": 1,
      "max": 8
    },
    {
      "id": "width",
      "label": "Valley width",
      "type": "number",
      "default": 0.055,
      "min": 0.005,
      "max": 0.25
    },
    {
      "id": "height",
      "label": "Mountain height",
      "type": "number",
      "default": 0.55,
      "min": 0,
      "max": 1
    },
    {
      "id": "meander",
      "label": "Meandering",
      "type": "number",
      "default": 0.4,
      "min": 0,
      "max": 1
    }
  ]
};
