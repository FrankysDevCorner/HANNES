// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "C", implemented: true, generator: true },
  "type": "ridged-mountains",
  "label": "Ridged Mountains",
  "category": "Generators",
  "description": "Generate sharp ridges and branching mountain structures with optional domain warping.",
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
      "label": "Mountain heightmap",
      "type": "heightmap"
    },
    {
      "id": "ridges",
      "label": "Ridge mask",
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
      "max": 2147483647
    },
    {
      "id": "scale",
      "label": "Mountain scale",
      "type": "number",
      "default": 4,
      "min": 0.1,
      "max": 64
    },
    {
      "id": "octaves",
      "label": "Detail octaves",
      "type": "integer",
      "default": 5,
      "min": 1,
      "max": 12
    },
    {
      "id": "roughness",
      "label": "Detail persistence",
      "type": "number",
      "default": 0.55,
      "min": 0.01,
      "max": 1
    },
    {
      "id": "sharpness",
      "label": "Ridge sharpness",
      "type": "number",
      "default": 2,
      "min": 0.5,
      "max": 8
    },
    {
      "id": "warp",
      "label": "Ridge distortion",
      "type": "number",
      "default": 0.35,
      "min": 0,
      "max": 2
    },
    {
      "id": "blend",
      "label": "Terrain blend",
      "type": "number",
      "default": 1,
      "min": 0,
      "max": 1
    }
  ]
};

import { generateRidgedHeightmap } from "./implementation.js";
export const execute = (inputs, parameters) => {
  const result = generateRidgedHeightmap(parameters, inputs.heightmap);
  return result.heightmap ? result : { heightmap: result, ridges: result };
};
