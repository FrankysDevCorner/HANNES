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
const types = new Set(["height-select", "combine", "domain-warp", "field-interference", "masked-blend", "slope-blend"]);
// Category entrypoint: node definitions physically match the editor category.
import { definition as d0 } from "./combine/definition.js";
import { definition as d2 } from "./domain-warp/definition.js";
import { definition as d3 } from "./field-interference/definition.js";
import { definition as d4 } from "./masked-blend/definition.js";
import { definition as d5 } from "./slope-blend/definition.js";
import { definition as heightSelect } from "./height-select/definition.js";
export const definitions = [heightSelect,d0,d2,d3,d4,d5];
export const executors = Object.fromEntries(Object.entries(allExecutors).filter(([type]) => types.has(type)));

import {definition as composer} from "./terrain-composer/definition.js";
import {execute as compose} from "./terrain-composer/implementation.js";
definitions.push(composer);
executors[composer.type]=compose;
import {definition as world} from './world/definition.js';
import {execute as executeWorld} from './world/implementation.js';
definitions.push(world);
executors[world.type]=executeWorld;
