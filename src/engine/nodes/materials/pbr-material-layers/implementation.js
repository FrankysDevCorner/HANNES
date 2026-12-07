import { applyHeightMaterials } from "../../shared/algorithms/materials/material-layers.js";
import { requireInput } from "../../shared/adapters/require-input.js";
import { extractMaterialData } from "../material-extract/implementation.js";

const DEFAULT_LAYER = { name: "PBR Layer", height: 0.5, color: "#777d80" };
export function execute(inputs, parameters = {}) {
  const layers = Array.isArray(parameters.layers) && parameters.layers.length
    ? parameters.layers
    : [DEFAULT_LAYER];
  const heightmap = applyHeightMaterials(requireInput(inputs, "heightmap"), { layers });
  return { heightmap, material: extractMaterialData(heightmap, true) };
}
