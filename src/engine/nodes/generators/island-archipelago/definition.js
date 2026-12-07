// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  "type": "island-archipelago",
  "label": "Island / Archipelago",
  "category": "Generators",
  "description": "Generate seeded island groups with irregular coastlines; outputs terrain, land and coast masks. Sea level is a threshold for the masks.",
  "inputs": [],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Island terrain",
      "type": "heightmap"
    },
    {
      "id": "land",
      "label": "Land mask",
      "type": "heightmap"
    },
    {
      "id": "coast",
      "label": "Coast mask",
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
      "id": "count",
      "label": "Island count",
      "type": "integer",
      "default": 5,
      "min": 1,
      "max": 32
    },
    {
      "id": "coverage",
      "label": "Island size",
      "type": "number",
      "default": 0.5,
      "min": 0,
      "max": 1
    },
    {
      "id": "coastRoughness",
      "label": "Coast irregularity",
      "type": "number",
      "default": 0.35,
      "min": 0,
      "max": 1
    },
    {
      "id": "relief",
      "label": "Interior relief",
      "type": "number",
      "default": 0.6,
      "min": 0,
      "max": 1
    },
    {
      "id": "seaLevel",
      "label": "Sea level",
      "type": "number",
      "default": 0.42,
      "min": 0,
      "max": 1
    }
  ]
};

import { tiledGenerator } from "../../shared/algorithms/seamless/tile-mosaic.js";
import { islandArchipelago } from "./implementation.js";
export const execute = (_inputs, parameters) => tiledGenerator(islandArchipelago)(parameters);
