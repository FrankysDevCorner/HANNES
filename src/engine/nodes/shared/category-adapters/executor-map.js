// Shared legacy executor map. Preserve historical adapter precedence.
import { executors as exec0 } from "./generators.js";
import { executors as exec1 } from "./modifiers.js";
import { executors as exec2 } from "./math-values.js";
import { executors as exec3 } from "./filters.js";
import { executors as exec4 } from "./masks.js";
import { executors as exec5 } from "./materials.js";
import { executors as exec6 } from "./compositing.js";
import { executors as exec7 } from "./output.js";
import { executors as exec8 } from "./other.js";

export const legacyExecutors = Object.freeze(Object.assign({}, exec0, exec1, exec2, exec3, exec4, exec5, exec6, exec7, exec8));
