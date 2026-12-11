import { legacyExecutors as allExecutors } from "../shared/category-adapters/executor-map.js";
const types = new Set(["height-select", "combine", "domain-warp", "field-interference", "masked-blend", "slope-blend"]);
// Category entrypoint: node definitions physically match the editor category.
import { definition as combineDefinition } from "./combine/definition.js";
import { definition as domainWarpDefinition } from "./domain-warp/definition.js";
import { definition as fieldInterferenceDefinition } from "./field-interference/definition.js";
import { definition as maskedBlendDefinition } from "./masked-blend/definition.js";
import { definition as slopeBlendDefinition } from "./slope-blend/definition.js";
import { definition as heightSelect } from "./height-select/definition.js";
export const definitions = [heightSelect,combineDefinition,domainWarpDefinition,fieldInterferenceDefinition,maskedBlendDefinition,slopeBlendDefinition];
export const executors = Object.fromEntries(Object.entries(allExecutors).filter(([type]) => types.has(type)));

import {definition as composer} from "./terrain-composer/definition.js";
import {execute as compose} from "./terrain-composer/implementation.js";
definitions.push(composer);
executors[composer.type]=compose;
import {definition as world} from './world/definition.js';
import {execute as executeWorld} from './world/implementation.js';
definitions.push(world);
executors[world.type]=executeWorld;
