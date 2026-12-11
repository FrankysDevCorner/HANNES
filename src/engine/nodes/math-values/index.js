import { legacyExecutors as allExecutors } from "../shared/category-adapters/executor-map.js";
const types = new Set(["curve-remap", "math-expression", "remap", "vector-magnitude"]);
// Category entrypoint: node definitions physically match the editor category.
import { definition as curveRemapDefinition } from "./curve-remap/definition.js";
import { definition as mathExpressionDefinition } from "./math-expression/definition.js";
import { definition as remapDefinition } from "./remap/definition.js";
import { definition as vectorMagnitudeDefinition } from "./vector-magnitude/definition.js";
export const definitions = [curveRemapDefinition,mathExpressionDefinition,remapDefinition,vectorMagnitudeDefinition];
export const executors = Object.fromEntries(Object.entries(allExecutors).filter(([type]) => types.has(type)));
