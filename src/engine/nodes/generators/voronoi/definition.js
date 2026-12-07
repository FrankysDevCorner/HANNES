// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "voronoi",
  "label": "Voronoi / Cellular",
  "category": "Generators",
  "description": "Cell distances, random cell IDs, or boundaries.",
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
      "id": "cells",
      "label": "Cells per axis",
      "type": "integer",
      "default": 9,
      "min": 1,
      "max": 100
    },
    {
      "id": "jitter",
      "label": "Jitter",
      "type": "number",
      "default": 0.9,
      "min": 0,
      "max": 1
    },
    {
      "id": "mode",
      "label": "Mode",
      "type": "enum",
      "options": [
        "distance",
        "cells",
        "edges"
      ],
      "default": "distance"
    }
  ]
};
