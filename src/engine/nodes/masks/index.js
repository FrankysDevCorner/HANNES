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
import { definition as biomeDefinition } from "./biome-designer/definition.js";
import { execute as biomeExecute } from "./biome-designer/implementation.js";
const types = new Set(["biome-designer","combine-masks", "field-painter", "height-band-mask", "mask-painter", "material-mask", "radial-mask", "slope-mask", "threshold-mask"]);
// Category entrypoint: node definitions physically match the editor category.
import { definition as d0 } from "./combine-masks/definition.js";
import { definition as d1 } from "./field-painter/definition.js";
import { definition as d2 } from "./height-band-mask/definition.js";
import { definition as d4 } from "./mask-painter/definition.js";
import { definition as d6 } from "./material-mask/definition.js";
import { definition as d7 } from "./radial-mask/definition.js";
import { definition as d8 } from "./slope-mask/definition.js";
import { definition as d9 } from "./threshold-mask/definition.js";
import { definition as splineDefinition } from "./spline/definition.js";
import { execute as splineExecute } from "./spline/implementation.js";
export const definitions = [splineDefinition,biomeDefinition,d0,d1,d2,d4,d6,d7,d8,d9];
export const executors = { ...Object.fromEntries(Object.entries(allExecutors).filter(([type]) => types.has(type))), "spline": splineExecute, "biome-designer": biomeExecute };

