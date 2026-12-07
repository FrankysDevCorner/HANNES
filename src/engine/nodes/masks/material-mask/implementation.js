import { maskMaterialData } from "../../shared/algorithms/materials/material-mask.js";
import { requireInput } from "../../shared/adapters/require-input.js";
export const execute = (inputs, params) => maskMaterialData(requireInput(inputs, "material"), requireInput(inputs, "mask"), params);
