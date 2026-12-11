// Internal execution compatibility adapters; public categories are defined by category folders.
import { definition as combineDefinition } from "../../compositing/combine/definition.js";
import { execute as combineExecutor } from "../../compositing/combine/implementation.js";
import { definition as maskedBlendDefinition } from "../../compositing/masked-blend/definition.js";
import { execute as maskedBlendExecutor } from "../../compositing/masked-blend/implementation.js";
import { definition as domainWarpDefinition } from "../../compositing/domain-warp/definition.js";
import { execute as domainWarpExecutor } from "../../compositing/domain-warp/implementation.js";
import { definition as slopeBlendDefinition } from "../../compositing/slope-blend/definition.js";
import { execute as slopeBlendExecutor } from "../../compositing/slope-blend/implementation.js";
import { definition as fieldInterferenceDefinition } from "../../compositing/field-interference/definition.js";
import { execute as fieldInterferenceExecutor } from "../../compositing/field-interference/implementation.js";
export const definitions = [combineDefinition,maskedBlendDefinition,domainWarpDefinition,slopeBlendDefinition,fieldInterferenceDefinition];
export const executors = {"combine":combineExecutor,"masked-blend":maskedBlendExecutor,"domain-warp":domainWarpExecutor,"slope-blend":slopeBlendExecutor,"field-interference":fieldInterferenceExecutor};
