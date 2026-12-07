export const definition = {
  native: { category: "B", implemented: true, generator: true },
  "type": "alluvial-fan",
  "label": "Alluvial Fan",
  "category": "Generators",
  "description": "Generate a radial sediment fan with distributary channels.",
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
      "id": "radius",
      "label": "Fan radius",
      "type": "number",
      "default": 0.75,
      "min": 0.05,
      "max": 1.5
    },
    {
      "id": "angle",
      "label": "Opening angle",
      "type": "number",
      "default": 100,
      "min": 10,
      "max": 180
    },
    {
      "id": "elevation",
      "label": "Elevation",
      "type": "number",
      "default": 0.65,
      "min": 0,
      "max": 1
    },
    {
      "id": "direction",
      "label": "Direction",
      "type": "number",
      "default": 90,
      "min": 0,
      "max": 360
    },
    {
      "id": "channels",
      "label": "Channel density",
      "type": "integer",
      "default": 9,
      "min": 1,
      "max": 32
    }
  ]
};
