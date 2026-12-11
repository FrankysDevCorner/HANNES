import { executors as adapter2 } from "../adapters/vectors.js";
import { executors as adapter1 } from "../adapters/transforms.js";
import { executors as adapter0 } from "../adapters/creative.js";
// Internal execution compatibility adapters; public categories are defined by category folders.
import { definition as mathExpressionDefinition } from "../../math-values/math-expression/definition.js";
import { execute as localExecute0 } from "../../math-values/math-expression/definition.js";
const e0 = localExecute0;
import { definition as remapDefinition } from "../../math-values/remap/definition.js";
const e2 = (...args) => adapter1["remap"](...args);
import { definition as vectorMagnitudeDefinition } from "../../math-values/vector-magnitude/definition.js";
const e3 = (...args) => adapter2["vector-magnitude"](...args);
import { definition as curveRemapDefinition } from "../../math-values/curve-remap/definition.js";
const e4 = (...args) => adapter0["curve-remap"](...args);
export const definitions = [mathExpressionDefinition,remapDefinition,vectorMagnitudeDefinition,curveRemapDefinition];
export const executors = {"math-expression":e0,"remap":e2,"vector-magnitude":e3,"curve-remap":e4};
