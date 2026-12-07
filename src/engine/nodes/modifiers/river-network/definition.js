// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "D", implemented: true, generator: false },
  "type": "river-network",
  "label": "River Network",
  "category": "Modifiers",
  "description": "Extract D8 downhill drainage, upstream catchment accumulation, river channels, proximity-based moisture and optionally carved beds. Local depressions are sinks; no depression filling or physical water simulation.",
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
      "label": "Carved terrain",
      "type": "heightmap"
    },
    {
      "id": "rivers",
      "label": "River mask",
      "type": "heightmap"
    },
    {
      "id": "moisture",
      "label": "Moisture mask",
      "type": "heightmap"
    },
    {
      "id": "accumulation",
      "label": "Catchment accumulation",
      "type": "heightmap"
    },
    {
      "id": "flow",
      "label": "Downhill direction",
      "type": "vector-field"
    }
  ],
  "parameters": [
    {
      "id": "threshold",
      "label": "River threshold",
      "type": "number",
      "default": 0.55,
      "min": 0,
      "max": 1
    },
    {
      "id": "depth",
      "label": "Carving depth",
      "type": "number",
      "default": 0.04,
      "min": 0,
      "max": 1
    },
    {
      "id": "width",
      "label": "Channel radius (pixels)",
      "type": "integer",
      "default": 1,
      "min": 0,
      "max": 16
    },
    {
      "id": "moistureRadius",
      "label": "Moisture radius (pixels)",
      "type": "integer",
      "default": 8,
      "min": 0,
      "max": 64
    },
    {
      "id": "bankShape",
      "label": "Riverbank shape",
      "type": "number",
      "default": 1,
      "min": 0.25,
      "max": 4
    }
  ]
};
