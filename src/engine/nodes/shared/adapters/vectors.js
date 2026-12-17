import { definition as directionalFieldDefinition } from "../../generators/directional-field/definition.js";
import { definition as gradientFieldDefinition } from "../../filters/gradient-field/definition.js";
import { definition as curlFieldDefinition } from "../../filters/curl-field/definition.js";
import { definition as vectorWarpDefinition } from "../../modifiers/vector-warp/definition.js";
import { definition as vectorMagnitudeDefinition } from "../../math-values/vector-magnitude/definition.js";
/** Vector-field nodes. */
import { directionalField, gradientField, curlField, vectorWarp, vectorToHeightmap, } from "../algorithms/vectors/vector-fields.js";
import { requireInput } from "./require-input.js";
export const definitions = [
  directionalFieldDefinition,
  gradientFieldDefinition,
  curlFieldDefinition,
  vectorWarpDefinition,
  vectorMagnitudeDefinition
];

export const executors = {
    "directional-field": (_inputs, params) => directionalField(params),
    "gradient-field": (inputs, params) => gradientField(requireInput(inputs, "heightmap"), params),
    "curl-field": (inputs, params) => curlField(requireInput(inputs, "heightmap"), params),
    "vector-warp": (inputs, params) => vectorWarp(requireInput(inputs, "heightmap"), requireInput(inputs, "vector"), params),
    "vector-magnitude": (inputs, params) => vectorToHeightmap(requireInput(inputs, "vector"), params),
};
