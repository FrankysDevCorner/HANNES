export const definition = {
  native: { category: "B", implemented: true, generator: false },
  "type": "sediment-deposition",
  "label": "Sediment Deposition",
  "category": "Modifiers",
  "description": "Raise low and gently sloping areas with procedural sediment.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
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
      "id": "seed",
      "label": "Seed",
      "type": "integer",
      "default": 42,
      "min": 0,
      "max": 2147483647
    },
    {
      "id": "amount",
      "label": "Sediment amount",
      "type": "number",
      "default": 0.18,
      "min": 0,
      "max": 1
    },
    {
      "id": "strength",
      "label": "Deposition strength",
      "type": "number",
      "default": 0.8,
      "min": 0,
      "max": 1
    },
    {
      "id": "slope",
      "label": "Slope influence",
      "type": "number",
      "default": 0.8,
      "min": 0,
      "max": 1
    },
    {
      "id": "distribution",
      "label": "Sediment distribution",
      "type": "number",
      "default": 0.7,
      "min": 0,
      "max": 1
    },
    {
      "id": "roughness",
      "label": "Surface roughness",
      "type": "number",
      "default": 0.15,
      "min": 0,
      "max": 1
    }
  ]
};
