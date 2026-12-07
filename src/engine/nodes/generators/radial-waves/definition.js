// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "radial-waves",
  "label": "Radial / Spiral Waves",
  "category": "Generators",
  "description": "Rings and spiral wave fields.",
  "inputs": [],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {
      "id": "resolution",
      "label": "Resolution",
      "type": "integer",
      "default": 256,
      "min": 2,
      "max": 4096
    },
    {
      "id": "frequency",
      "label": "Frequency",
      "type": "number",
      "default": 12,
      "min": 1,
      "max": 100
    },
    {
      "id": "spiral",
      "label": "Spiral turns",
      "type": "number",
      "default": 0,
      "min": -20,
      "max": 20
    },
    {
      "id": "centerX",
      "label": "Center X",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "centerY",
      "label": "Center Y",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "amplitude",
      "label": "Amplitude",
      "type": "number",
      "default": 1,
      "min": 0,
      "max": 1
    }
  ]
};
