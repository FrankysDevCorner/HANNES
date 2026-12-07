// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "crop",
  "label": "Crop",
  "description": "Select a region and resample it to the current canvas resolution.",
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
      "id": "startX",
      "label": "Start X",
      "type": "number",
      "default": 0,
      "min": 0,
      "max": 1,
      "step": 0.01
    },
    {
      "id": "startY",
      "label": "Start Y",
      "type": "number",
      "default": 0,
      "min": 0,
      "max": 1,
      "step": 0.01
    },
    {
      "id": "cropWidth",
      "label": "Width",
      "type": "number",
      "default": 1,
      "min": 0.01,
      "max": 1,
      "step": 0.01
    },
    {
      "id": "cropHeight",
      "label": "Height",
      "type": "number",
      "default": 1,
      "min": 0.01,
      "max": 1,
      "step": 0.01
    }
  ]
};
