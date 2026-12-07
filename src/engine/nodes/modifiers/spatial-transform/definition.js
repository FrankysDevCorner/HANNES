// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "spatial-transform",
  "label": "Spatial Transform",
  "description": "Rotate, scale and translate terrain coordinates.",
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
      "id": "rotation",
      "label": "Rotation (degrees)",
      "type": "number",
      "default": 0,
      "min": -180,
      "max": 180,
      "step": 1
    },
    {
      "id": "zoom",
      "label": "Scale",
      "type": "number",
      "default": 1,
      "min": 0.1,
      "max": 5,
      "step": 0.01
    },
    {
      "id": "translateX",
      "label": "Translate X",
      "type": "number",
      "default": 0,
      "min": -1,
      "max": 1,
      "step": 0.01
    },
    {
      "id": "translateY",
      "label": "Translate Y",
      "type": "number",
      "default": 0,
      "min": -1,
      "max": 1,
      "step": 0.01
    },
    {
      "id": "boundary",
      "label": "Boundary",
      "type": "enum",
      "default": "Clamp",
      "options": [
        "Clamp",
        "Repeat",
        "Mirror"
      ]
    }
  ]
};
