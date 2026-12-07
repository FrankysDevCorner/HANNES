// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "transform",
  "label": "Height Transform",
  "category": "Modifiers",
  "description": "Invert (1−h), multiply and offset heights. Disable Clamp to 0–1 to preserve signed or out-of-range results; a negative Scale performs true negation.",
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
      "id": "invert",
      "label": "Invert",
      "type": "boolean",
      "default": false
    },
    {
      "id": "scale",
      "label": "Scale (signed multiplier)",
      "type": "number",
      "default": 1,
      "sliderMin": -2,
      "sliderMax": 2,
      "sliderStep": 0.05,
      "valueKind": "signed-multiplier"
    },
    {
      "id": "offset",
      "label": "Offset (signed)",
      "type": "number",
      "default": 0,
      "sliderMin": -1,
      "sliderMax": 1,
      "sliderStep": 0.01,
      "valueKind": "signed"
    },
    {
      "id": "clamp",
      "label": "Clamp to 0–1",
      "type": "boolean",
      "default": true
    }
  ]
};
