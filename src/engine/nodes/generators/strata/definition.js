// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "strata",
  "label": "Strata Generator",
  "category": "Generators",
  "description": "Warped repeating sediment layers.",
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
      "id": "layers",
      "label": "Layers",
      "type": "integer",
      "default": 14,
      "min": 1,
      "max": 200
    },
    {
      "id": "angle",
      "label": "Direction",
      "type": "number",
      "default": 20,
      "min": 0,
      "max": 360
    },
    {
      "id": "warp",
      "label": "Warp",
      "type": "number",
      "default": 0.15,
      "min": 0,
      "max": 1
    }
  ]
};
