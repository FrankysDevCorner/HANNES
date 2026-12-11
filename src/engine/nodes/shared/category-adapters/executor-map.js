// Shared legacy executor map. Preserve historical adapter precedence.
import { executors as generatorsExecutors } from "./generators.js";
import { executors as modifiersExecutors } from "./modifiers.js";
import { executors as mathValuesExecutors } from "./math-values.js";
import { executors as filtersExecutors } from "./filters.js";
import { executors as masksExecutors } from "./masks.js";
import { executors as materialsExecutors } from "./materials.js";
import { executors as compositingExecutors } from "./compositing.js";
import { executors as outputExecutors } from "./output.js";
import { executors as otherExecutors } from "./other.js";

export const legacyExecutors = Object.freeze(Object.assign({}, generatorsExecutors, modifiersExecutors, mathValuesExecutors, filtersExecutors, masksExecutors, materialsExecutors, compositingExecutors, outputExecutors, otherExecutors));
