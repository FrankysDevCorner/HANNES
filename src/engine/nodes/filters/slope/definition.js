// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "slope",
  "label": "Slope Filter",
  "category": "Filters",
  "description": "Extract slope magnitude as a grayscale field.",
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
      "id": "strength",
      "label": "Strength",
      "type": "number",
      "default": 4,
      "min": 0,
      "max": 100
    }
  ]
};
