// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  "type": "material-merge",
  "label": "Material Merge",
  "category": "Advanced Materials",
  "description": "Blend two material data streams or PBR Material bundles. An optional mask controls where Material B appears; choose linear, smooth or hard transitions.",
  "inputs": [
    {
      "id": "a",
      "label": "Material A",
      "type": "material"
    },
    {
      "id": "b",
      "label": "Material B",
      "type": "material"
    },
    {
      "id": "mask",
      "label": "Blend mask (optional)",
      "type": "heightmap",
      "optional": true
    }
  ],
  "outputs": [
    {
      "id": "material",
      "label": "Merged materials",
      "type": "material"
    }
  ],
  "parameters": [
    {
      "id": "blend",
      "label": "Material B strength",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "mode",
      "label": "Mask transition",
      "type": "enum",
      "default": "Linear",
      "options": ["Linear", "Smooth", "Hard"]
    },
    {
      "id": "threshold",
      "label": "Hard threshold",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "invert",
      "label": "Invert mask",
      "type": "enum",
      "default": "No",
      "options": ["No", "Yes"]
    }
  ]
};
