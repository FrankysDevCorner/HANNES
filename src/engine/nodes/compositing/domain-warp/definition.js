// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, generator: false },
  "type": "domain-warp",
  "label": "Domain Warp",
  "category": "Compositing",
  "description": "Displace A along a direction using B as a displacement field.",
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
      "id": "strength",
      "label": "Strength",
      "type": "number",
      "default": 0.15,
      "min": 0,
      "max": 2
    },
    {
      "id": "angle",
      "label": "Angle",
      "type": "number",
      "default": 90,
      "min": 0,
      "max": 360
    },
    {
      "id": "inputStart",
      "label": "Input start",
      "type": "number",
      "default": 0,
      "sliderMin": 0,
      "sliderMax": 1
    },
    {
      "id": "inputEnd",
      "label": "Input end",
      "type": "number",
      "default": 1,
      "sliderMin": 0,
      "sliderMax": 1
    }
  ]
};
