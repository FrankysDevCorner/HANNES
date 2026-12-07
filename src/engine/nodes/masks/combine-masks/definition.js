// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, generator: false },
  "type": "combine-masks",
  "label": "Combine Masks",
  "category": "Masks",
  "description": "Compose two grayscale masks using multiply, add, subtract, min or max.",
  "inputs": [
    {
      "id": "a",
      "label": "Mask A",
      "type": "heightmap"
    },
    {
      "id": "b",
      "label": "Mask B",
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
      "id": "operation",
      "label": "Operation",
      "type": "enum",
      "default": "multiply",
      "options": [
        "multiply",
        "add",
        "subtract",
        "min",
        "max"
      ]
    },
    {
      "id": "invertA",
      "label": "Invert A",
      "type": "boolean",
      "default": false
    },
    {
      "id": "invertB",
      "label": "Invert B",
      "type": "boolean",
      "default": false
    }
  ]
};
