import { definition as category0_0 } from "../../modifiers/crater-stamp/definition.js";
import { definition as category0_1 } from "../../modifiers/crop/definition.js";
import { definition as category0_3 } from "../../modifiers/glacier-carver/definition.js";
import { definition as category0_4 } from "../../modifiers/hydraulic-erosion/definition.js";
import { definition as category0_6 } from "../../modifiers/karst-sinkholes/definition.js";
import { definition as category0_7 } from "../../modifiers/mirror/definition.js";
import { definition as category0_8 } from "../../modifiers/path-carver/definition.js";
import { definition as category0_9 } from "../../modifiers/plateau/definition.js";
import { definition as category0_10 } from "../../modifiers/repeat/definition.js";
import { definition as category0_11 } from "../../modifiers/river-carving/definition.js";
import { definition as category0_12 } from "../../modifiers/river-network/definition.js";
import { definition as category0_13 } from "../../modifiers/sculpt-layer/definition.js";
import { definition as category0_14 } from "../../modifiers/seamless-terrain/definition.js";
import { definition as category0_15 } from "../../modifiers/spatial-transform/definition.js";
import { definition as category0_16 } from "../../modifiers/spatial-warp/definition.js";
import { definition as category0_17 } from "../../modifiers/terrace/definition.js";
import { definition as category0_18 } from "../../modifiers/thermal-erosion/definition.js";
import { definition as category0_19 } from "../../modifiers/transform/definition.js";
import { definition as category0_20 } from "../../modifiers/vector-warp/definition.js";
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
const category0 = [category0_0, category0_1, category0_3, category0_4, category0_6, category0_7, category0_8, category0_9, category0_10, category0_11, category0_12, category0_13, category0_14, category0_15, category0_16, category0_17, category0_18, category0_19, category0_20];
const category1 = [category1_0, category1_1, category1_2, category1_3, category1_5, category1_6, category1_7, category1_8, category1_9, category1_10, category1_11, category1_12, category1_13];
const categoryDefinitions = new Map([...category0, ...category1].map(def => [def.type, def]));
import { plateauHeightmap } from "../../modifiers/plateau/implementation.js";
import { craterStampHeightmap } from "../../modifiers/crater-stamp/implementation.js";
/** Single-input filters and analysis: terrace, normal map, sculpt layer, terrain aspect. */
import { gaussianBlurHeightmap } from "../../filters/gaussian-blur/implementation.js";
import { terrainAspect } from "../../filters/terrain-aspect/implementation.js";
import { generateNormalMap } from "../../filters/normal-map-generator/implementation.js";
import { sculptHeightmap } from "../../modifiers/sculpt-layer/implementation.js";
import { terraceHeightmap } from "../../modifiers/terrace/implementation.js";
import { requireInput } from "./require-input.js";
import { definition as bumpDefinition } from "../../filters/bump-map-generator/definition.js";
import { definition as roughnessDefinition } from "../../filters/roughness-map-generator/definition.js";
import { generateBumpMap } from "../../filters/bump-map-generator/implementation.js";
import { generateRoughnessMap } from "../../filters/roughness-map-generator/implementation.js";
export const definitions = ["bump-map-generator", "roughness-map-generator", "plateau", "crater-stamp", "gaussian-blur", "terrace", "normal-map-generator", "sculpt-layer", "terrain-aspect"].map(type => type === "bump-map-generator" ? bumpDefinition : type === "roughness-map-generator" ? roughnessDefinition : categoryDefinitions.get(type));
export const executors = {
    "bump-map-generator": (inputs, params) => generateBumpMap(requireInput(inputs, "heightmap"), params),
    "roughness-map-generator": (inputs, params) => generateRoughnessMap(requireInput(inputs, "heightmap"), params),
    plateau: (inputs, params) => plateauHeightmap(requireInput(inputs, "heightmap"), params),
    "crater-stamp": (inputs, params) => craterStampHeightmap(requireInput(inputs, "heightmap"), params),
    "gaussian-blur": (inputs, params) => gaussianBlurHeightmap(requireInput(inputs, "heightmap"), params),
    terrace: (inputs, parameters) => terraceHeightmap(requireInput(inputs, "heightmap"), parameters),
    "normal-map-generator": (inputs, params) => generateNormalMap(requireInput(inputs, "heightmap"), params),
    "sculpt-layer": (inputs, params) => sculptHeightmap(requireInput(inputs, "heightmap"), params),
    "terrain-aspect": (inputs, params) => terrainAspect(requireInput(inputs, "heightmap"), params),
};
