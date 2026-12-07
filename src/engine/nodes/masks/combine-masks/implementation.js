import { combineMasks } from "../../shared/algorithms/compositing/masks.js";
import { requireInput } from "../../shared/adapters/require-input.js";

export const execute = (inputs, parameters) =>
  combineMasks(requireInput(inputs, "a"), requireInput(inputs, "b"), parameters);
