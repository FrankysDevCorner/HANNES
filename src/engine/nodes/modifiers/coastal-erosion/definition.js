export const definition = {
  native: { category: "B", implemented: true, generator: false },
  "type": "coastal-erosion",
  "label": "Coastal Erosion",
  "category": "Modifiers",
  "description": "Shape a local shoreline into beaches and cliffs.",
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
      "id": "seaLevel",
      "label": "Sea level",
      "type": "number",
      "default": 0.35,
      "min": -1,
      "max": 2
    },
    {
      "id": "strength",
      "label": "Erosion strength",
      "type": "number",
      "default": 0.7,
      "min": 0,
      "max": 1
    },
    {
      "id": "cliff",
      "label": "Cliff steepness",
      "type": "number",
      "default": 0.8,
      "min": 0,
      "max": 1
    },
    {
      "id": "irregularity",
      "label": "Coast irregularity",
      "type": "number",
      "default": 0.25,
      "min": 0,
      "max": 1
    },
    {
      "id": "beach",
      "label": "Beach width",
      "type": "number",
      "default": 0.08,
      "min": 0.001,
      "max": 0.5
    }
  ]
};
