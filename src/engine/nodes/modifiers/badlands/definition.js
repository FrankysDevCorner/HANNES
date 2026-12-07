export const definition = {
  native: { category: "B", implemented: true, generator: false },
  "type": "badlands",
  "label": "Badlands Modifier",
  "category": "Modifiers",
  "description": "Carve stylized slope-dependent gullies and sediment layers into existing terrain.",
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
      "id": "strength",
      "label": "Strength",
      "type": "number",
      "default": 0.75,
      "min": 0,
      "max": 1
    },
    {
      "id": "density",
      "label": "Gully density",
      "type": "number",
      "default": 12,
      "min": 1,
      "max": 80
    },
    {
      "id": "depth",
      "label": "Gully depth",
      "type": "number",
      "default": 0.22,
      "min": 0,
      "max": 1
    },
    {
      "id": "layers",
      "label": "Sediment layers",
      "type": "integer",
      "default": 9,
      "min": 0,
      "max": 40
    },
    {
      "id": "weathering",
      "label": "Weathering",
      "type": "number",
      "default": 0.35,
      "min": 0,
      "max": 1
    }
  ]
};
