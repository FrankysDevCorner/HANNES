// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  "type": "procedural-material-distribution",
  "label": "Procedural Material Distribution",
  "category": "Advanced Materials",
  "description": "Expert materials: height-based layers plus slope, river and noise influences. Optional masks must match terrain resolution. Height values stay unchanged. Material data exposes the computed procedural channel weights.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
    },
    {
      "id": "slope",
      "label": "Slope mask (optional)",
      "type": "heightmap",
      "optional": true
    },
    {
      "id": "river",
      "label": "River mask (optional)",
      "type": "heightmap",
      "optional": true
    },
    {
      "id": "noise",
      "label": "Variation mask (optional)",
      "type": "heightmap",
      "optional": true
    }
  ],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Material terrain",
      "type": "heightmap"
    },
    {"id": "material", "label": "Material data", "type": "material"}
  ],
  "parameters": [
    {
      "id": "slopeScale",
      "label": "Slope sensitivity",
      "type": "number",
      "default": 6,
      "min": 0,
      "max": 100
    }
  ]
};
