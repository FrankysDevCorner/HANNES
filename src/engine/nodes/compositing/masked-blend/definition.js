// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, generator: false },
  "type": "masked-blend",
  "label": "Masked Blend",
  "category": "Compositing",
  "description": "Blend terrain B into terrain A only where the mask is white.",
  "inputs": [
    {
      "id": "a",
      "label": "Heightmap A",
      "type": "heightmap"
    },
    {
      "id": "b",
      "label": "Heightmap B",
      "type": "heightmap"
    },
    {
      "id": "mask",
      "label": "Mask",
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
      "id": "strength",
      "label": "Strength",
      "type": "number",
      "default": 1,
      "min": 0,
      "max": 1
    },
    {
      "id": "invertMask",
      "label": "Invert mask",
      "type": "boolean",
      "default": false
    }
  ]
};
