// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "karst-sinkholes",
  "label": "Karst / Sinkhole",
  "category": "Modifiers",
  "description": "Seeded stylized dolines carved into incoming terrain. Outputs carved heightmap and sinkhole influence mask; no underground caves.",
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
      "label": "Karst terrain",
      "type": "heightmap"
    },
    {
      "id": "sinkholes",
      "label": "Sinkhole mask",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "seed",
      "label": "Seed",
      "type": "integer",
      "default": 42,
      "min": 0,
      "max": 2147483647
    },
    {
      "id": "count",
      "label": "Sinkhole count",
      "type": "integer",
      "default": 12,
      "min": 1,
      "max": 100
    },
    {
      "id": "radius",
      "label": "Sinkhole radius",
      "type": "number",
      "default": 0.07,
      "min": 0.005,
      "max": 0.5
    },
    {
      "id": "depth",
      "label": "Sinkhole depth",
      "type": "number",
      "default": 0.25,
      "min": 0,
      "max": 1
    },
    {
      "id": "irregularity",
      "label": "Edge irregularity",
      "type": "number",
      "default": 0.35,
      "min": 0,
      "max": 1
    },
    {
      "id": "rim",
      "label": "Raised rim",
      "type": "number",
      "default": 0.15,
      "min": 0,
      "max": 1
    }
  ]
};
