export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "bump-map-generator",
  "label": "Bump Map Generator",
  "category": "Materials",
  "description": "Generate a grayscale bump texture from a scalar field.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Source field",
      "type": "heightmap"
    }
  ],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Bump preview",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "strength",
      "label": "Detail strength",
      "type": "number",
      "default": 1,
      "min": 0,
      "max": 10
    },
    {
      "id": "invert",
      "label": "Invert",
      "type": "boolean",
      "default": false
    }
  ]
};
