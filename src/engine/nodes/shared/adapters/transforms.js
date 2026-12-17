import { definition as transformDefinition } from "../../modifiers/transform/definition.js";
import { definition as remapDefinition } from "../../math-values/remap/definition.js";
import { definition as spatialTransformDefinition } from "../../modifiers/spatial-transform/definition.js";
import { definition as mirrorDefinition } from "../../modifiers/mirror/definition.js";
import { definition as repeatDefinition } from "../../modifiers/repeat/definition.js";
import { definition as cropDefinition } from "../../modifiers/crop/definition.js";
import { definition as spatialWarpDefinition } from "../../modifiers/spatial-warp/definition.js";
/** Geometry and range transforms: transform, normalize, remap and the spatial modifiers. */
import { spatialModify } from "../algorithms/modifiers/spatial-modifiers.js";
import { transformHeightmap } from "../algorithms/modifiers/transform.js";
import { rangeRemap } from "../algorithms/modifiers/range-remap.js";
import { requireInput } from "./require-input.js";
export const definitions = [
  transformDefinition,
  remapDefinition,
  spatialTransformDefinition,
  mirrorDefinition,
  repeatDefinition,
  cropDefinition,
  spatialWarpDefinition
];

export const executors = {
  transform: (inputs, parameters) =>
    transformHeightmap(requireInput(inputs, "heightmap"), parameters),
  remap: (inputs, parameters) => rangeRemap(requireInput(inputs, "heightmap"), { mode: "automatic", ...parameters }),
  ...Object.fromEntries(
    [spatialTransformDefinition, mirrorDefinition, repeatDefinition, cropDefinition, spatialWarpDefinition].map(({ type }) => [
      type,
      (inputs, params) => spatialModify(requireInput(inputs, "heightmap"), type, params),
    ]),
  ),
};
