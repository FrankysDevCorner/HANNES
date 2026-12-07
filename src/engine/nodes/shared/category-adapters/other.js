// Reroute nodes pass through their input without a shared executor map.
import { definition as d0 } from "../../other/reroute-heightmap/definition.js";
import { execute as e0 } from "../../other/reroute-heightmap/implementation.js";
import { definition as d1 } from "../../other/reroute-vector-field/definition.js";
import { execute as e1 } from "../../other/reroute-vector-field/implementation.js";
import { definition as d2 } from "../../other/reroute-material/definition.js";
import { execute as e2 } from "../../other/reroute-material/implementation.js";
export const definitions = [d0,d1,d2];
export const executors = {"reroute-heightmap":e0,"reroute-vector-field":e1,"reroute-material":e2};
