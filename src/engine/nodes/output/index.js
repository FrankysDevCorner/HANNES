import { legacyExecutors as allExecutors } from "../shared/category-adapters/executor-map.js";
const types = new Set(["multi-channel-output", "output", "terrain-output-simple", "seamless-terrain-output", "terrain-output-material"]);
// Category entrypoint: node definitions physically match the editor category.
import { definition as d0 } from "./multi-channel-output/definition.js";
import { definition as d1 } from "./output/definition.js";
import { definition as d2 } from "./seamless-terrain-output/definition.js";
import { definition as d3 } from "./terrain-output-simple/definition.js";
import { definition as d4 } from "./terrain-output-material/definition.js";
export const definitions = [d0,d1,d2,d3,d4];
export const executors = Object.fromEntries(Object.entries(allExecutors).filter(([type]) => types.has(type)));
