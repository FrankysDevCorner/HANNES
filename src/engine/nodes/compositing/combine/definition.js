export const definition = {
  native: { category: "C", implemented: true, generator: false },
  "type": "combine",
  "label": "Combine",
  "category": "Compositing",
  "description": "Combine two heightmaps. Disable Clamp to 0–1 to preserve negative subtraction or sums above 1.",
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
      "id": "operation",
      "label": "Operation",
      "type": "enum",
      "default": "add",
      "options": [
        "add",
        "subtract",
        "absolute-difference",
        "multiply",
        "min",
        "max",
        "average",
        "blend",
        "power",
        "divide",
        "modulo",
        "greater",
        "less",
        "smoothstep"
      ]
    },
    {
      "id": "blend",
      "label": "Blend (A → B)",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1,
      "step": 0.01
    },
    {
      "id": "width",
      "label": "Smoothstep width",
      "type": "number",
      "default": 0.1,
      "min": 0.0001,
      "max": 1
    },
    {
      "id": "clamp",
      "label": "Clamp to 0–1",
      "type": "boolean",
      "default": true
    }
  ]
};
