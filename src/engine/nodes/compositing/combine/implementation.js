import { combineHeightmaps } from "../../shared/algorithms/compositing/combine.js";
import { requireInput } from "../../shared/adapters/require-input.js";

export const execute = (inputs, parameters) =>
  combineHeightmaps(requireInput(inputs, "a"), requireInput(inputs, "b"), parameters);
