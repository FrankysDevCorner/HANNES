export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "remap",
  "label": "Remap",
  "category": "Math & Values",
  "description": "Map automatic or explicit input ranges to free output endpoints.",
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
      "label": "Input Range",
      "type": "enum",
      "options": [
        "automatic",
        "manual"
      ],
      "default": "automatic"
    },
    {
      "id": "inputStart",
      "label": "Input Start",
      "type": "number",
      "default": 0,
      "step": 0.01,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "inputEnd",
      "label": "Input End",
      "type": "number",
      "default": 1,
      "step": 0.01,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "outputStart",
      "label": "Output Start",
      "type": "number",
      "default": 0,
      "step": 0.01,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "outputEnd",
      "label": "Output End",
      "type": "number",
      "default": 1,
      "step": 0.01,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "clamp",
      "label": "Clamp outside input",
      "type": "boolean",
      "default": true
    }
  ]
};
