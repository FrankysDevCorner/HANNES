// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "directional-blur",
  "label": "Directional Blur",
  "category": "Filters",
  "description": "Smooth horizontally, vertically, or in both directions.",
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
      "id": "radius",
      "label": "Radius",
      "type": "integer",
      "default": 2,
      "min": 1,
      "max": 20
    },
    {
      "id": "direction",
      "label": "Direction",
      "type": "enum",
      "options": [
        "both",
        "horizontal",
        "vertical"
      ],
      "default": "both"
    }
  ]
};
