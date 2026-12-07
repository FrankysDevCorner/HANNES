export const definition = {
  native: { category: "B", implemented: true, generator: false },
  "type": "reality-warp",
  "label": "Reality Warp",
  "category": "Modifiers",
  "description": "Twist, stretch and fold terrain coordinates with seeded distortion.",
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
      "default": 42,
      "min": 0,
      "max": 2147483647,
      "type": "integer"
    },
    {
      "id": "twist",
      "label": "Twist",
      "default": 0.6,
      "min": -2,
      "max": 2,
      "type": "number"
    },
    {
      "id": "stretch",
      "label": "Stretch",
      "default": 0,
      "min": -1,
      "max": 1,
      "type": "number"
    },
    {
      "id": "folding",
      "label": "Folding",
      "default": 0,
      "min": 0,
      "max": 1,
      "type": "number"
    },
    {
      "id": "distortion",
      "label": "Distortion",
      "default": 0.15,
      "min": 0,
      "max": 1,
      "type": "number"
    },
    {
      "id": "frequency",
      "label": "Warp frequency",
      "default": 4,
      "min": 1,
      "max": 20,
      "type": "number"
    }
  ]
};
