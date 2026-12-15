// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "sculpt-layer",
  "label": "Sculpt Layer",
  "category": "Game Design",
  "description": "Paint non-destructive raise, lower, flatten and smooth strokes over an incoming heightmap. Open node properties to paint.",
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
      "label": "Sculpted terrain",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "coordinateSpace",
      "label": "Coordinate Space",
      "type": "enum",
      "options": [
        "Local (per Tile)",
        "Global (entire Terrain)"
      ],
      "default": "Local (per Tile)"
    },
    {
      "id": "clamp",
      "label": "Clamp 0–1",
      "type": "boolean",
      "default": true
    }
  ]
};
