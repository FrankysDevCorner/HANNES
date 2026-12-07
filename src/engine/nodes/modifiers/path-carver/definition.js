// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "path-carver",
  "label": "Path Carver",
  "category": "Modifiers",
  "description": "Carve a controllable three-point curved road, trail or channel corridor into an existing heightmap; separate path influence mask. No interactive path editor.",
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
      "label": "Carved terrain",
      "type": "heightmap"
    },
    {
      "id": "path",
      "label": "Path mask",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "startX",
      "label": "Start X",
      "type": "number",
      "default": 0.1,
      "min": 0,
      "max": 1
    },
    {
      "id": "startY",
      "label": "Start Y",
      "type": "number",
      "default": 0.25,
      "min": 0,
      "max": 1
    },
    {
      "id": "midX",
      "label": "Control X",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "midY",
      "label": "Control Y",
      "type": "number",
      "default": 0.6,
      "min": 0,
      "max": 1
    },
    {
      "id": "endX",
      "label": "End X",
      "type": "number",
      "default": 0.9,
      "min": 0,
      "max": 1
    },
    {
      "id": "endY",
      "label": "End Y",
      "type": "number",
      "default": 0.3,
      "min": 0,
      "max": 1
    },
    {
      "id": "width",
      "label": "Path half-width",
      "type": "number",
      "default": 0.035,
      "min": 0.002,
      "max": 0.5
    },
    {
      "id": "depth",
      "label": "Cut depth",
      "type": "number",
      "default": 0.12,
      "min": 0,
      "max": 1
    },
    {
      "id": "flatten",
      "label": "Corridor flattening",
      "type": "number",
      "default": 0.65,
      "min": 0,
      "max": 1
    },
    {
      "id": "shoulder",
      "label": "Shoulder falloff",
      "type": "number",
      "default": 0.65,
      "min": 0,
      "max": 1
    }
  ]
};
