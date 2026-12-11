import { legacyExecutors as allExecutors } from "../shared/category-adapters/executor-map.js";
const types = new Set(["curve-remap", "math-expression", "remap", "vector-magnitude"]);
// Category entrypoint: node definitions physically match the editor category.
import { definition as d0 } from "./curve-remap/definition.js";
import { definition as d1 } from "./math-expression/definition.js";
import { definition as d4 } from "./remap/definition.js";
import { definition as d5 } from "./vector-magnitude/definition.js";
export const definitions = [d0,d1,d4,d5];
export const executors = Object.fromEntries(Object.entries(allExecutors).filter(([type]) => types.has(type)));
