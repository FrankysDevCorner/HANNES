// Reroute nodes pass through their input without a shared executor map.
import { definition as rerouteHeightmapDefinition } from "../../other/reroute-heightmap/definition.js";
import { execute as rerouteHeightmapExecutor } from "../../other/reroute-heightmap/implementation.js";
import { definition as rerouteVectorFieldDefinition } from "../../other/reroute-vector-field/definition.js";
import { execute as rerouteVectorFieldExecutor } from "../../other/reroute-vector-field/implementation.js";
import { definition as rerouteMaterialDefinition } from "../../other/reroute-material/definition.js";
import { execute as rerouteMaterialExecutor } from "../../other/reroute-material/implementation.js";
export const definitions = [rerouteHeightmapDefinition,rerouteVectorFieldDefinition,rerouteMaterialDefinition];
export const executors = {"reroute-heightmap":rerouteHeightmapExecutor,"reroute-vector-field":rerouteVectorFieldExecutor,"reroute-material":rerouteMaterialExecutor};
