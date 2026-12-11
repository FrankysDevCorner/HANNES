import { legacyExecutors as allExecutors } from "../shared/category-adapters/executor-map.js";
const types = new Set(["multi-channel-output", "output", "terrain-output-simple", "seamless-terrain-output", "terrain-output-material"]);
// Category entrypoint: node definitions physically match the editor category.
import { definition as multiChannelOutputDefinition } from "./multi-channel-output/definition.js";
import { definition as outputDefinition } from "./output/definition.js";
import { definition as seamlessTerrainOutputDefinition } from "./seamless-terrain-output/definition.js";
import { definition as terrainOutputSimpleDefinition } from "./terrain-output-simple/definition.js";
import { definition as terrainOutputMaterialDefinition } from "./terrain-output-material/definition.js";
export const definitions = [multiChannelOutputDefinition,outputDefinition,seamlessTerrainOutputDefinition,terrainOutputSimpleDefinition,terrainOutputMaterialDefinition];
export const executors = Object.fromEntries(Object.entries(allExecutors).filter(([type]) => types.has(type)));
