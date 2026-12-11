import { legacyExecutors as allExecutors } from "../shared/category-adapters/executor-map.js";
const types = new Set(["reroute-heightmap", "reroute-material", "reroute-vector-field", "resolution-resample"]);
// Category entrypoint: node definitions physically match the editor category.
import { definition as rerouteHeightmapDefinition } from "./reroute-heightmap/definition.js";
import { definition as rerouteMaterialDefinition } from "./reroute-material/definition.js";
import { definition as rerouteVectorFieldDefinition } from "./reroute-vector-field/definition.js";
import { definition as resampleDefinition } from "./resolution-resample/definition.js";
import { execute as resampleExecute } from "./resolution-resample/implementation.js";
export const definitions = [rerouteHeightmapDefinition,rerouteMaterialDefinition,rerouteVectorFieldDefinition,resampleDefinition];
export const executors = {...Object.fromEntries(Object.entries(allExecutors).filter(([type]) => types.has(type))), "resolution-resample":resampleExecute};
