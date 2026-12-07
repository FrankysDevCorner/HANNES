import { maskedBlend } from "../../shared/algorithms/compositing/masks.js";
import { requireInput } from "../../shared/adapters/require-input.js";

export const execute = (inputs, parameters) =>
  maskedBlend(requireInput(inputs, "a"), requireInput(inputs, "b"), requireInput(inputs, "mask"), parameters);
