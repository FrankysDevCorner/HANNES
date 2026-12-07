// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "D", implemented: true, generator: false },
  "type": "distance-transform",
  "label": "Distance Transform",
  "category": "Filters",
  "description": "Distance to pixels at or above threshold.",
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
      "id": "threshold",
      "label": "Threshold",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "maxDistance",
      "label": "Distance range (px)",
      "type": "number",
      "default": 64,
      "min": 1,
      "max": 2048
    }
  ]
};
