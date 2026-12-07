// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "fault-lines",
  "label": "Fault Lines",
  "category": "Generators",
  "description": "Procedural stepped faults and fracture bands. Optional base terrain overlay and separate fault influence mask.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Base terrain (optional)",
      "type": "heightmap",
      "optional": true
    }
  ],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Faulted terrain",
      "type": "heightmap"
    },
    {
      "id": "faults",
      "label": "Fault influence",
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
      "id": "seed",
      "label": "Seed",
      "type": "integer",
      "default": 42,
      "min": 0
    },
    {
      "id": "count",
      "label": "Fault count",
      "type": "integer",
      "default": 5,
      "min": 1,
      "max": 50
    },
    {
      "id": "offset",
      "label": "Displacement",
      "type": "number",
      "default": 0.13,
      "min": 0,
      "max": 1
    },
    {
      "id": "softness",
      "label": "Softness",
      "type": "number",
      "default": 0.018,
      "min": 0.0001,
      "max": 1
    },
    {
      "id": "blend",
      "label": "Terrain displacement",
      "type": "number",
      "default": 0.65,
      "min": 0,
      "max": 1
    }
  ]
};
