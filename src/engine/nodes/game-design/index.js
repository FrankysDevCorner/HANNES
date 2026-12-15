import { definition as road } from "./road-path/definition.js";
import { definition as river } from "./river-path/definition.js";
import { roadPath, riverPath } from "./road-path/implementation.js";
import { definition } from "./building-pad/definition.js";
import { buildingPad } from "./building-pad/implementation.js";
import { requireInput } from "../require-input.js";

export const definitions = [definition, road, river];
export const executors = {
  "river-path": (inputs, params) => riverPath(requireInput(inputs, "heightmap"), params),
  "road-path": (inputs, params) => roadPath(requireInput(inputs, "heightmap"), params),
  "building-pad": (inputs, params) => buildingPad(requireInput(inputs, "heightmap"), params),
};
