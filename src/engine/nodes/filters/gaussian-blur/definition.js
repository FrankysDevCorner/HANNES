// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "gaussian-blur",
  "label": "Gaussian Blur",
  "category": "Filters",
  "description": "Smooth heightmap detail and sharp transitions with a Gaussian filter.",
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
      "label": "Smoothed terrain",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "radius",
      "label": "Radius",
      "type": "integer",
      "default": 3,
      "min": 0,
      "max": 20
    },
    {
      "id": "strength",
      "label": "Strength",
      "type": "number",
      "default": 1,
      "min": 0,
      "max": 1
    }
  ]
};
