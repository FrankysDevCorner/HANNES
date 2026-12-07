export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "height-band-mask",
  "label": "Height Band Mask",
  "category": "Masks",
  "description": "Select a height interval with optional soft edges; reverse start and end to invert the mask.",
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
      "id": "low",
      "label": "Band start",
      "type": "number",
      "default": 0.35,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "high",
      "label": "Band end",
      "type": "number",
      "default": 0.55,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "feather",
      "label": "Soft edge",
      "type": "number",
      "default": 0.05,
      "min": 0,
      "sliderMin": 0,
      "sliderMax": 1
    }
  ]
};
