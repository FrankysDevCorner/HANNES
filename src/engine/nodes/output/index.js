import { executors as exec0 } from "../shared/category-adapters/generators.js";
import { executors as exec1 } from "../shared/category-adapters/modifiers.js";
import { executors as exec2 } from "../shared/category-adapters/math-values.js";
import { executors as exec3 } from "../shared/category-adapters/filters.js";
import { executors as exec4 } from "../shared/category-adapters/masks.js";
import { executors as exec5 } from "../shared/category-adapters/materials.js";
import { executors as exec6 } from "../shared/category-adapters/compositing.js";
import { executors as exec7 } from "../shared/category-adapters/output.js";
import { executors as exec8 } from "../shared/category-adapters/other.js";
const allExecutors = Object.assign({},exec0,exec1,exec2,exec3,exec4,exec5,exec6,exec7,exec8);
const types = new Set(["multi-channel-output", "output", "terrain-output-simple", "seamless-terrain-output", "terrain-output-material"]);
// Category entrypoint: node definitions physically match the editor category.
import { definition as d0 } from "./multi-channel-output/definition.js";
import { definition as d1 } from "./output/definition.js";
import { definition as d2 } from "./seamless-terrain-output/definition.js";
import { definition as d3 } from "./terrain-output-simple/definition.js";
import { definition as d4 } from "./terrain-output-material/definition.js";
export const definitions = [d0,d1,d2,d3,d4];
export const executors = Object.fromEntries(Object.entries(allExecutors).filter(([type]) => types.has(type)));
