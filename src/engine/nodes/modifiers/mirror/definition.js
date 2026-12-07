// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "mirror",
  "label": "Mirror",
  "description": "Flip the terrain horizontally or vertically.",
  "category": "Modifiers",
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
      "id": "axis",
      "label": "Axis",
      "type": "enum",
      "default": "Horizontal",
      "options": [
        "Horizontal",
        "Vertical",
        "Both"
      ]
    }
  ]
};
