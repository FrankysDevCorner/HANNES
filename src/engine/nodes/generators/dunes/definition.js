// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "dunes",
  "label": "Dune Generator",
  "category": "Generators",
  "description": "Directional asymmetric sand-like ridges.",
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
      "id": "frequency",
      "label": "Frequency",
      "type": "number",
      "default": 12,
      "min": 1,
      "max": 100
    },
    {
      "id": "direction",
      "label": "Wind direction",
      "type": "number",
      "default": 30,
      "min": 0,
      "max": 360
    },
    {
      "id": "asymmetry",
      "label": "Asymmetry",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "irregularity",
      "label": "Irregularity",
      "type": "number",
      "default": 0.25,
      "min": 0,
      "max": 2
    }
  ]
};
