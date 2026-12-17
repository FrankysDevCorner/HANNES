import { definition as bumpMapGeneratorDefinition } from "../../filters/bump-map-generator/definition.js";
import { definition as roughnessMapGeneratorDefinition } from "../../filters/roughness-map-generator/definition.js";
import { definition as plateauDefinition } from "../../modifiers/plateau/definition.js";
import { definition as craterStampDefinition } from "../../modifiers/crater-stamp/definition.js";
import { definition as gaussianBlurDefinition } from "../../filters/gaussian-blur/definition.js";
import { definition as terraceDefinition } from "../../modifiers/terrace/definition.js";
import { definition as normalMapGeneratorDefinition } from "../../filters/normal-map-generator/definition.js";
import { definition as sculptLayerDefinition } from "../../modifiers/sculpt-layer/definition.js";
import { definition as terrainAspectDefinition } from "../../filters/terrain-aspect/definition.js";
import { plateauHeightmap } from "../../modifiers/plateau/implementation.js";
import { craterStampHeightmap } from "../../modifiers/crater-stamp/implementation.js";
/** Single-input filters and analysis: terrace, normal map, sculpt layer, terrain aspect. */
import { gaussianBlurHeightmap } from "../../filters/gaussian-blur/implementation.js";
import { terrainAspect } from "../../filters/terrain-aspect/implementation.js";
import { generateNormalMap } from "../../filters/normal-map-generator/implementation.js";
import { sculptHeightmap } from "../../modifiers/sculpt-layer/implementation.js";
import { terraceHeightmap } from "../../modifiers/terrace/implementation.js";
import { requireInput } from "./require-input.js";
import { generateBumpMap } from "../../filters/bump-map-generator/implementation.js";
import { generateRoughnessMap } from "../../filters/roughness-map-generator/implementation.js";
export const definitions = [
  bumpMapGeneratorDefinition,
  roughnessMapGeneratorDefinition,
  plateauDefinition,
  craterStampDefinition,
  gaussianBlurDefinition,
  terraceDefinition,
  normalMapGeneratorDefinition,
  sculptLayerDefinition,
  terrainAspectDefinition
];

export const executors = {
    "bump-map-generator": (inputs, params) => generateBumpMap(requireInput(inputs, "heightmap"), params),
    "roughness-map-generator": (inputs, params) => generateRoughnessMap(requireInput(inputs, "heightmap"), params),
    plateau: (inputs, params) => plateauHeightmap(requireInput(inputs, "heightmap"), params),
    "crater-stamp": (inputs, params) => craterStampHeightmap(requireInput(inputs, "heightmap"), params),
    "gaussian-blur": (inputs, params) => gaussianBlurHeightmap(requireInput(inputs, "heightmap"), params),
    terrace: (inputs, parameters) => terraceHeightmap(requireInput(inputs, "heightmap"), parameters),
    "normal-map-generator": (inputs, params) => generateNormalMap(requireInput(inputs, "heightmap"), params),
    "sculpt-layer": (inputs, params) => sculptHeightmap(requireInput(inputs, "heightmap"), params),
    "terrain-aspect": (inputs, params) => terrainAspect(requireInput(inputs, "heightmap"), params),
};
