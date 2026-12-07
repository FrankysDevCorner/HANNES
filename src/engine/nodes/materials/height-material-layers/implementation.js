import { applyHeightMaterials } from "../../shared/algorithms/materials/material-layers.js";
import { requireInput } from "../../shared/adapters/require-input.js";
import { extractMaterialData } from "../material-extract/implementation.js";
export const execute = (inputs, params) => {
  const heightmap = applyHeightMaterials(requireInput(inputs, "heightmap"), params);
  return { heightmap, material: extractMaterialData(heightmap, true) };
};
