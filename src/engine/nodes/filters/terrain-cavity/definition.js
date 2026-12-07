// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "terrain-cavity",
  "label": "Terrain Cavity",
  "category": "Filters",
  "description": "Approximate local terrain enclosure for material masks; not ray-traced ambient occlusion.",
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
      "label": "Sample radius (px)",
      "type": "integer",
      "default": 8,
      "min": 1,
      "max": 64
    },
    {
      "id": "strength",
      "label": "Strength",
      "type": "number",
      "default": 4,
      "min": 0,
      "max": 100
    },
    {
      "id": "mode",
      "label": "Output",
      "type": "enum",
      "options": [
        "cavity",
        "exposure"
      ],
      "default": "cavity"
    }
  ]
};
