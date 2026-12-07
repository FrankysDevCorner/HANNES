export const definition = {
  native: { category: "B", implemented: true, generator: true },
  "type": "crystal-landscape",
  "label": "Crystal Landscape",
  "category": "Generators",
  "description": "Generate faceted polygonal peaks.",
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
      "default": 256,
      "min": 2,
      "max": 4096,
      "type": "integer"
    },
    {
      "id": "seed",
      "label": "Seed",
      "default": 42,
      "min": 0,
      "max": 2147483647,
      "type": "integer"
    },
    {
      "id": "density",
      "label": "Crystal density",
      "default": 7,
      "min": 1,
      "max": 32,
      "type": "integer"
    },
    {
      "id": "height",
      "label": "Crystal height",
      "default": 0.85,
      "min": 0,
      "max": 2,
      "type": "number"
    },
    {
      "id": "facets",
      "label": "Facet count",
      "default": 5,
      "min": 3,
      "max": 12,
      "type": "integer"
    },
    {
      "id": "sharpness",
      "label": "Sharpness",
      "default": 0.65,
      "min": 0,
      "max": 1,
      "type": "number"
    },
    {
      "id": "orientation",
      "label": "Orientation",
      "default": 0,
      "min": -180,
      "max": 180,
      "type": "number"
    }
  ]
};
