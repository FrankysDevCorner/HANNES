// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "radial-mask",
  "label": "Radial Mask",
  "category": "Masks",
  "description": "Create a circular grayscale selection field. White means affected; black means unaffected.",
  "inputs": [],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Mask (grayscale)",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "resolution",
      "label": "Resolution",
      "type": "integer",
      "default": 256,
      "min": 2,
      "max": 4096
    },
    {
      "id": "centerX",
      "label": "Center X",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "centerY",
      "label": "Center Y",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "radius",
      "label": "Radius",
      "type": "number",
      "default": 0.3,
      "min": 0.001,
      "max": 2
    },
    {
      "id": "softness",
      "label": "Soft edge",
      "type": "number",
      "default": 0.15,
      "min": 0,
      "max": 2
    },
    {
      "id": "invert",
      "label": "Invert",
      "type": "boolean",
      "default": false
    }
  ]
};
