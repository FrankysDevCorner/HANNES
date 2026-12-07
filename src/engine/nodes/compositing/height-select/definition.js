// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, generator: false },
  "type": "height-select",
  "label": "Height Select",
  "category": "Compositing",
  "description": "Select B based on the height values of A.",
  "inputs": [
    {
      "id": "a",
      "label": "Field A",
      "type": "heightmap"
    },
    {
      "id": "b",
      "label": "Field B",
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
      "min": 0.0001,
      "sliderMin": 0.0001,
      "sliderMax": 1
    }
  ]
};
