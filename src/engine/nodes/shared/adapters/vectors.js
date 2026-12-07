import { definition as category0_0 } from "../../generators/crater-field/definition.js";
import { definition as category0_1 } from "../../generators/directional-field/definition.js";
import { definition as category0_2 } from "../../generators/dunes/definition.js";
import { definition as category0_3 } from "../../generators/fault-lines/definition.js";
import { definition as category0_4 } from "../../generators/island-archipelago/definition.js";
import { definition as category0_5 } from "../../generators/noise/definition.js";
import { definition as category0_6 } from "../../generators/radial-waves/definition.js";
import { definition as category0_7 } from "../../generators/reaction-diffusion/definition.js";
import { definition as category0_8 } from "../../generators/ridged-mountains/definition.js";
import { definition as category0_9 } from "../../generators/shape/definition.js";
import { definition as category0_10 } from "../../generators/strata/definition.js";
import { definition as category0_11 } from "../../generators/tectonic-plates/definition.js";
import { definition as category0_12 } from "../../generators/volcano/definition.js";
import { definition as category0_13 } from "../../generators/voronoi/definition.js";
import { definition as category1_0 } from "../../filters/curl-field/definition.js";
import { definition as category1_1 } from "../../filters/curvature-analysis/definition.js";
import { definition as category1_2 } from "../../filters/directional-blur/definition.js";
import { definition as category1_3 } from "../../filters/distance-transform/definition.js";
import { definition as category1_5 } from "../../filters/gaussian-blur/definition.js";
import { definition as category1_6 } from "../../filters/gradient-field/definition.js";
import { definition as category1_7 } from "../../filters/histogram-equalize/definition.js";
import { definition as category1_8 } from "../../filters/normal-map-generator/definition.js";
import { definition as category1_9 } from "../../filters/pixelate-field/definition.js";
import { definition as category1_10 } from "../../filters/sharpen/definition.js";
import { definition as category1_11 } from "../../filters/slope/definition.js";
import { definition as category1_12 } from "../../filters/terrain-aspect/definition.js";
import { definition as category1_13 } from "../../filters/terrain-cavity/definition.js";
import { definition as category2_0 } from "../../modifiers/crater-stamp/definition.js";
import { definition as category2_1 } from "../../modifiers/crop/definition.js";
import { definition as category2_3 } from "../../modifiers/glacier-carver/definition.js";
import { definition as category2_4 } from "../../modifiers/hydraulic-erosion/definition.js";
import { definition as category2_6 } from "../../modifiers/karst-sinkholes/definition.js";
import { definition as category2_7 } from "../../modifiers/mirror/definition.js";
import { definition as category2_8 } from "../../modifiers/path-carver/definition.js";
import { definition as category2_9 } from "../../modifiers/plateau/definition.js";
import { definition as category2_10 } from "../../modifiers/repeat/definition.js";
import { definition as category2_11 } from "../../modifiers/river-carving/definition.js";
import { definition as category2_12 } from "../../modifiers/river-network/definition.js";
import { definition as category2_13 } from "../../modifiers/sculpt-layer/definition.js";
import { definition as category2_14 } from "../../modifiers/seamless-terrain/definition.js";
import { definition as category2_15 } from "../../modifiers/spatial-transform/definition.js";
import { definition as category2_16 } from "../../modifiers/spatial-warp/definition.js";
import { definition as category2_17 } from "../../modifiers/terrace/definition.js";
import { definition as category2_18 } from "../../modifiers/thermal-erosion/definition.js";
import { definition as category2_19 } from "../../modifiers/transform/definition.js";
import { definition as category2_20 } from "../../modifiers/vector-warp/definition.js";
import { definition as category3_0 } from "../../math-values/curve-remap/definition.js";
import { definition as category3_1 } from "../../math-values/math-expression/definition.js";
import { definition as category3_4 } from "../../math-values/remap/definition.js";
import { definition as category3_5 } from "../../math-values/vector-magnitude/definition.js";
const category0 = [category0_0, category0_1, category0_2, category0_3, category0_4, category0_5, category0_6, category0_7, category0_8, category0_9, category0_10, category0_11, category0_12, category0_13];
const category1 = [category1_0, category1_1, category1_2, category1_3, category1_5, category1_6, category1_7, category1_8, category1_9, category1_10, category1_11, category1_12, category1_13];
const category2 = [category2_0, category2_1, category2_3, category2_4, category2_6, category2_7, category2_8, category2_9, category2_10, category2_11, category2_12, category2_13, category2_14, category2_15, category2_16, category2_17, category2_18, category2_19, category2_20];
const category3 = [category3_0, category3_1, category3_4, category3_5];
const categoryDefinitions = new Map([...category0, ...category1, ...category2, ...category3].map(def => [def.type, def]));
/** Vector-field nodes. */
import {
  directionalField,
  gradientField,
  curlField,
  vectorWarp,
  vectorToHeightmap,
} from "../algorithms/vectors/vector-fields.js";
import { requireInput } from "./require-input.js";

export const definitions = ["directional-field", "gradient-field", "curl-field", "vector-warp", "vector-magnitude"] .map(type => categoryDefinitions.get(type));

export const executors = {
  "directional-field": (_inputs, params) => directionalField(params),
  "gradient-field": (inputs, params) => gradientField(requireInput(inputs, "heightmap"), params),
  "curl-field": (inputs, params) => curlField(requireInput(inputs, "heightmap"), params),
  "vector-warp": (inputs, params) =>
    vectorWarp(requireInput(inputs, "heightmap"), requireInput(inputs, "vector"), params),
  "vector-magnitude": (inputs, params) => vectorToHeightmap(requireInput(inputs, "vector"), params),
};
