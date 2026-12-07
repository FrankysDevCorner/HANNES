export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  "type": "material-mask",
  "label": "Material Mask",
  "category": "Masks",
  "description": "Modify one or more material channels using a scalar mask. Select channels from connected material layers. Optional normalization affects all weights.",
  "inputs": [
    {
      "id": "material",
      "label": "Material data",
      "type": "material"
    },
    {
      "id": "mask",
      "label": "Control mask",
      "type": "heightmap"
    }
  ],
  "outputs": [
    {
      "id": "material",
      "label": "Masked materials",
      "type": "material"
    }
  ],
  "parameters": [
    {
      "id": "channels",
      "label": "Material channels",
      "type": "text",
      "default": "1"
    },
    {
      "id": "operation",
      "label": "Operation",
      "type": "enum",
      "options": [
        "Multiply",
        "Add",
        "Replace",
        "Erase"
      ],
      "default": "Multiply"
    },
    {
      "id": "strength",
      "label": "Strength",
      "type": "number",
      "default": 1,
      "min": 0,
      "max": 1
    },
    {
      "id": "normalize",
      "label": "Normalize distribution",
      "type": "boolean",
      "default": false
    }
  ]
};
