export const definition = {
  native: { category: "B", implemented: true, generator: true },
  "type": "alien-terrain",
  "label": "Alien Terrain",
  "category": "Generators",
  "description": "Generate distorted concentric and angular alien terrain.",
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
      "id": "scale",
      "label": "Pattern scale",
      "default": 1,
      "min": 0.2,
      "max": 5,
      "type": "number"
    },
    {
      "id": "symmetry",
      "label": "Symmetry",
      "default": 6,
      "min": 1,
      "max": 16,
      "type": "integer"
    },
    {
      "id": "rings",
      "label": "Ring density",
      "default": 5,
      "min": 1,
      "max": 20,
      "type": "number"
    },
    {
      "id": "distortion",
      "label": "Distortion",
      "default": 0.35,
      "min": 0,
      "max": 1,
      "type": "number"
    },
    {
      "id": "chaos",
      "label": "Chaos",
      "default": 0.2,
      "min": 0,
      "max": 1,
      "type": "number"
    }
  ]
};
