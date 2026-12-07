export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "curve-remap",
  "label": "Curve Remap",
  "category": "Math & Values",
  "description": "Range/gamma remapping or five-anchor curve remapping.",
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
      "id": "mode",
      "label": "Remap mode",
      "type": "enum",
      "options": [
        "range",
        "anchors"
      ],
      "default": "range"
    },
    {
      "id": "quarter",
      "label": "Curve at 25%",
      "type": "number",
      "default": 0.25,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "mid",
      "label": "Curve at 50%",
      "type": "number",
      "default": 0.5,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "threeQuarter",
      "label": "Curve at 75%",
      "type": "number",
      "default": 0.75,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "anchorLow",
      "label": "Curve at 0%",
      "type": "number",
      "default": 0,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "anchorHigh",
      "label": "Curve at 100%",
      "type": "number",
      "default": 1,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "strength",
      "label": "Curve strength",
      "type": "number",
      "default": 1,
      "min": 0,
      "max": 1
    },
    {
      "id": "smooth",
      "label": "Smooth transitions",
      "type": "boolean",
      "default": true
    },
    {
      "id": "low",
      "label": "Input low",
      "type": "number",
      "default": 0.2,
      "min": -10,
      "max": 10
    },
    {
      "id": "high",
      "label": "Input high",
      "type": "number",
      "default": 0.8,
      "min": -10,
      "max": 10
    },
    {
      "id": "gamma",
      "label": "Gamma",
      "type": "number",
      "default": 1,
      "min": 0.01,
      "max": 10
    },
    {
      "id": "steps",
      "label": "Steps (0=off)",
      "type": "integer",
      "default": 0,
      "min": 0,
      "max": 128
    }
  ]
};
