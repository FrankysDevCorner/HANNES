import { executors as adapter0 } from "../adapters/output.js";
// Internal execution compatibility adapters; public categories are defined by category folders.
import { definition as d0 } from "../../output/multi-channel-output/definition.js";
const e0 = (...args) => adapter0["multi-channel-output"](...args);
import { definition as d1 } from "../../output/output/definition.js";
const e1 = (...args) => adapter0["output"](...args);
import { definition as d2 } from "../../output/seamless-terrain-output/definition.js";
const e2 = (...args) => adapter0["seamless-terrain-output"](...args);
import { definition as d3 } from "../../output/terrain-output-simple/definition.js";
const e3 = (...args) => adapter0["terrain-output-simple"](...args);
import { definition as d4 } from "../../output/terrain-output-material/definition.js";
const e4 = (...args) => adapter0["terrain-output-material"](...args);
export const definitions = [d0,d1,d2,d3,d4];
export const executors = {"multi-channel-output":e0,"output":e1,"seamless-terrain-output":e2,"terrain-output-simple":e3,"terrain-output-material":e4};
