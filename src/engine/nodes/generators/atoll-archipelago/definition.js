export const definition = {
  native: { category: "B", implemented: true, generator: true },
  "type": "atoll-archipelago",
  "label": "Atoll / Archipelago",
  "category": "Generators",
  "description": "Generate island chains with optional reef rings and lagoons.",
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
      "id": "count",
      "label": "Island count",
      "type": "integer",
      "default": 5,
      "min": 1,
      "max": 32
    },
    {
      "id": "size",
      "label": "Island size",
      "type": "number",
      "default": 0.16,
      "min": 0.02,
      "max": 0.5
    },
    {
      "id": "height",
      "label": "Island height",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "distribution",
      "label": "Distribution",
      "type": "number",
      "default": 0.8,
      "min": 0,
      "max": 1
    },
    {
      "id": "irregularity",
      "label": "Shape irregularity",
      "type": "number",
      "default": 0.35,
      "min": 0,
      "max": 1
    },
    {
      "id": "atoll",
      "label": "Atoll influence",
      "type": "number",
      "default": 0.65,
      "min": 0,
      "max": 1
    }
  ]
};
