export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "threshold-mask",
  "label": "Threshold Mask",
  "category": "Masks",
  "description": "Turn noise or any grayscale field into a mask with adjustable threshold, soft edge, contrast and inversion.",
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
      "label": "Mask (grayscale)",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "threshold",
      "label": "Threshold",
      "type": "number",
      "default": 0.5,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "softness",
      "label": "Soft edge",
      "type": "number",
      "default": 0.1,
      "min": 0,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "contrast",
      "label": "Contrast",
      "type": "number",
      "default": 1,
      "min": 0.001,
      "max": 100
    },
    {
      "id": "invert",
      "label": "Invert",
      "type": "boolean",
      "default": false
    }
  ]
};
