// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "pixelate-field",
  "label": "Pixelate Field",
  "category": "Filters",
  "description": "Create square pixel blocks in any scalar field. Useful for retro terrain and mask styling; preserves image dimensions.",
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
      "id": "blockSize",
      "label": "Block size (px)",
      "type": "integer",
      "default": 8,
      "min": 1,
      "max": 256
    },
    {
      "id": "mode",
      "label": "Sampling",
      "type": "enum",
      "options": [
        "average",
        "center"
      ],
      "default": "average"
    }
  ]
};
