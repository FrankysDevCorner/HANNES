import { legacyExecutors as allExecutors } from "../shared/category-adapters/executor-map.js";
const types = new Set(["reroute-heightmap", "reroute-material", "reroute-vector-field", "resolution-resample"]);
// Category entrypoint: node definitions physically match the editor category.
import { definition as d0 } from "./reroute-heightmap/definition.js";
import { definition as d1 } from "./reroute-material/definition.js";
import { definition as d2 } from "./reroute-vector-field/definition.js";
import { definition as resampleDefinition } from "./resolution-resample/definition.js";
import { execute as resampleExecute } from "./resolution-resample/implementation.js";
export const definitions = [d0,d1,d2,resampleDefinition];
export const executors = {...Object.fromEntries(Object.entries(allExecutors).filter(([type]) => types.has(type))), "resolution-resample":resampleExecute};
