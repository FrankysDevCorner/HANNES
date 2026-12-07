import { creativeExecutors, creativeDefinitions } from "../../shared/adapters/creative-library.js";
import { requireInput } from "../../shared/adapters/require-input.js";
const definition = creativeDefinitions.find(item => item.type === "height-select");
export const execute = (inputs, parameters) => {
  for (const port of definition.inputs) if (!port.optional) requireInput(inputs, port.id);
  return creativeExecutors["height-select"](inputs, parameters);
};
