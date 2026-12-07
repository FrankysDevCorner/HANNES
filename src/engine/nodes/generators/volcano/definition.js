// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "volcano",
  "label": "Volcano",
  "category": "Generators",
  "description": "Create one or more volcanic cones with summit craters and irregular flanks.",
  "inputs": [],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Volcanic heightmap",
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
      "id": "cones",
      "label": "Volcano count",
      "type": "integer",
      "default": 1,
      "min": 1,
      "max": 12
    },
    {
      "id": "height",
      "label": "Cone height",
      "type": "number",
      "default": 0.85,
      "min": 0,
      "max": 1
    },
    {
      "id": "radius",
      "label": "Cone radius",
      "type": "number",
      "default": 0.32,
      "min": 0.04,
      "max": 1
    },
    {
      "id": "steepness",
      "label": "Flank steepness",
      "type": "number",
      "default": 1.8,
      "min": 0.3,
      "max": 8
    },
    {
      "id": "craterRadius",
      "label": "Crater radius",
      "type": "number",
      "default": 0.22,
      "min": 0,
      "max": 0.8
    },
    {
      "id": "craterDepth",
      "label": "Crater depth",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "distortion",
      "label": "Natural distortion",
      "type": "number",
      "default": 0.18,
      "min": 0,
      "max": 1
    }
  ]
};

import { tiledGenerator } from "../../shared/algorithms/seamless/tile-mosaic.js";
import { generateVolcanoHeightmap } from "./implementation.js";
export const execute = (_inputs, parameters) => tiledGenerator(generateVolcanoHeightmap)(parameters);
