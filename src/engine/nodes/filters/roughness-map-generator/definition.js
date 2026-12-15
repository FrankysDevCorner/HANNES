export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "roughness-map-generator",
  "label": "Roughness Map Generator",
  "category": "Materials",
  "description": "Generate a grayscale roughness texture from a scalar field.",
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
      "label": "Roughness preview",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "minRoughness",
      "label": "Minimum roughness",
      "type": "number",
      "default": 0.15,
      "min": 0,
      "max": 1
    },
    {
      "id": "maxRoughness",
      "label": "Maximum roughness",
      "type": "number",
      "default": 0.95,
      "min": 0,
      "max": 1
    },
    {
      "id": "contrast",
      "label": "Contrast",
      "type": "number",
      "default": 1,
      "min": 0,
      "max": 5
    },
    {
      "id": "invert",
      "label": "Invert",
      "type": "boolean",
      "default": false
    }
  ]
};
