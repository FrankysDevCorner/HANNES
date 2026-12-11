import { legacyExecutors as allExecutors } from "../shared/category-adapters/executor-map.js";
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

