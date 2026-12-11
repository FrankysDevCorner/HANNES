import { legacyExecutors as allExecutors } from "../shared/category-adapters/executor-map.js";
import { definition as biomeDefinition } from "./biome-designer/definition.js";
import { execute as biomeExecute } from "./biome-designer/implementation.js";
const types = new Set(["biome-designer","combine-masks", "field-painter", "height-band-mask", "mask-painter", "material-mask", "radial-mask", "slope-mask", "threshold-mask"]);
// Category entrypoint: node definitions physically match the editor category.
import { definition as combineMasksDefinition } from "./combine-masks/definition.js";
import { definition as fieldPainterDefinition } from "./field-painter/definition.js";
import { definition as heightBandMaskDefinition } from "./height-band-mask/definition.js";
import { definition as maskPainterDefinition } from "./mask-painter/definition.js";
import { definition as materialMaskDefinition } from "./material-mask/definition.js";
import { definition as radialMaskDefinition } from "./radial-mask/definition.js";
import { definition as slopeMaskDefinition } from "./slope-mask/definition.js";
import { definition as thresholdMaskDefinition } from "./threshold-mask/definition.js";
import { definition as splineDefinition } from "./spline/definition.js";
import { execute as splineExecute } from "./spline/implementation.js";
export const definitions = [splineDefinition,biomeDefinition,combineMasksDefinition,fieldPainterDefinition,heightBandMaskDefinition,maskPainterDefinition,materialMaskDefinition,radialMaskDefinition,slopeMaskDefinition,thresholdMaskDefinition];
export const executors = { ...Object.fromEntries(Object.entries(allExecutors).filter(([type]) => types.has(type))), "spline": splineExecute, "biome-designer": biomeExecute };

