import { thresholdMask } from "../../shared/algorithms/compositing/masks.js";
import { requireInput } from "../../require-input.js";

export const execute = (inputs, parameters) => thresholdMask(requireInput(inputs, "heightmap"), parameters);
