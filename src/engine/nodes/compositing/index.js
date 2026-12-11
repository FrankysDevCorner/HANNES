import { legacyExecutors as allExecutors } from "../shared/category-adapters/executor-map.js";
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
