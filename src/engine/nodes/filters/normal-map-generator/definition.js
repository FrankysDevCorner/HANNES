// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "normal-map-generator",
  "label": "Normal Map Generator",
  "category": "Materials",
  "description": "Create a tangent-space RGB normal map from any connected scalar field. Export PNG or send directly to Material Studio.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Height / detail field",
      "type": "heightmap"
    }
  ],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Normal preview",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "strength",
      "label": "Normal strength",
      "type": "number",
      "default": 2,
      "min": 0,
      "max": 100,
      "sliderMin": 0,
      "sliderMax": 10
    },
    {
      "id": "invertX",
      "label": "Invert X (red)",
      "type": "boolean",
      "default": false
    },
    {
      "id": "invertY",
      "label": "Invert Y (green)",
      "type": "boolean",
      "default": false
    }
  ]
};
