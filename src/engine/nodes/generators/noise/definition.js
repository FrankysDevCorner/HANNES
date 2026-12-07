// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "noise",
  "label": "Noise",
  "category": "Generators",
  "description": "Generate a deterministic procedural heightmap.",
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
      "id": "seed",
      "label": "Seed",
      "type": "integer",
      "default": 42,
      "min": 0,
      "max": 4294967295
    },
    {
      "id": "scale",
      "label": "Feature scale",
      "type": "number",
      "default": 5,
      "min": 0.01,
      "max": 1024,
      "sliderMin": 0.01,
      "sliderMax": 32,
      "sliderStep": 0.01
    },
    {
      "id": "octaves",
      "label": "Octaves",
      "type": "integer",
      "default": 5,
      "min": 1,
      "max": 32,
      "sliderMin": 1,
      "sliderMax": 16
    },
    {
      "id": "roughness",
      "label": "Roughness",
      "type": "number",
      "default": 0.55,
      "min": 0,
      "max": 1,
      "step": 0.01
    }
  ]
};


import { generateHeightmap } from "./implementation.js";
export const execute = (_inputs, parameters) => generateHeightmap(parameters);
