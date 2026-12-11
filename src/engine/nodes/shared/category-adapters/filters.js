import { executors as adapter2 } from "../adapters/vectors.js";
import { executors as adapter1 } from "../adapters/filters.js";
import { executors as adapter0 } from "../adapters/creative.js";
// Internal execution compatibility adapters; public categories are defined by category folders.
import { definition as gaussianBlurDefinition } from "../../filters/gaussian-blur/definition.js";
const e0 = (...args) => adapter1["gaussian-blur"](...args);
import { definition as normalMapGeneratorDefinition } from "../../filters/normal-map-generator/definition.js";
const e1 = (...args) => adapter1["normal-map-generator"](...args);
import { definition as terrainAspectDefinition } from "../../filters/terrain-aspect/definition.js";
const e2 = (...args) => adapter1["terrain-aspect"](...args);
import { definition as gradientFieldDefinition } from "../../filters/gradient-field/definition.js";
const e3 = (...args) => adapter2["gradient-field"](...args);
import { definition as curlFieldDefinition } from "../../filters/curl-field/definition.js";
const e4 = (...args) => adapter2["curl-field"](...args);
import { definition as curvatureAnalysisDefinition } from "../../filters/curvature-analysis/definition.js";
const e5 = (...args) => adapter0["curvature-analysis"](...args);
import { definition as terrainCavityDefinition } from "../../filters/terrain-cavity/definition.js";
const e6 = (...args) => adapter0["terrain-cavity"](...args);
import { definition as histogramEqualizeDefinition } from "../../filters/histogram-equalize/definition.js";
const e7 = (...args) => adapter0["histogram-equalize"](...args);
import { definition as pixelateFieldDefinition } from "../../filters/pixelate-field/definition.js";
const e8 = (...args) => adapter0["pixelate-field"](...args);
import { definition as directionalBlurDefinition } from "../../filters/directional-blur/definition.js";
const e9 = (...args) => adapter0["directional-blur"](...args);
import { definition as slopeDefinition } from "../../filters/slope/definition.js";
const e10 = (...args) => adapter0["slope"](...args);
import { definition as sharpenDefinition } from "../../filters/sharpen/definition.js";
const e12 = (...args) => adapter0["sharpen"](...args);
import { definition as distanceTransformDefinition } from "../../filters/distance-transform/definition.js";
const e13 = (...args) => adapter0["distance-transform"](...args);
import { definition as contourDefinition } from "../../filters/contour-lines/definition.js";
import { contourLines } from "../../filters/contour-lines/implementation.js";
import { requireInput } from "../adapters/require-input.js";
import { definition as bumpDefinition } from "../../filters/bump-map-generator/definition.js";
import { definition as roughnessDefinition } from "../../filters/roughness-map-generator/definition.js";
import { generateBumpMap } from "../../filters/bump-map-generator/implementation.js";
import { generateRoughnessMap } from "../../filters/roughness-map-generator/implementation.js";
import { definition as heightmapToLayerMapDefinition } from "../../filters/heightmap-to-layer-map/definition.js";
import { definition as layerMapToHeightmapDefinition } from "../../filters/layer-map-to-heightmap/definition.js";
import { heightmapToLayerMap } from "../../filters/heightmap-to-layer-map/implementation.js";
import { layerMapToHeightmap } from "../../filters/layer-map-to-heightmap/implementation.js";
export const definitions = [bumpDefinition, roughnessDefinition, contourDefinition, gaussianBlurDefinition, normalMapGeneratorDefinition, terrainAspectDefinition, gradientFieldDefinition, curlFieldDefinition, curvatureAnalysisDefinition, terrainCavityDefinition, histogramEqualizeDefinition, pixelateFieldDefinition, directionalBlurDefinition, slopeDefinition, sharpenDefinition, distanceTransformDefinition, heightmapToLayerMapDefinition, layerMapToHeightmapDefinition];
export const executors = {
    "heightmap-to-layer-map": (inputs) => heightmapToLayerMap(requireInput(inputs, "heightmap")),
    "layer-map-to-heightmap": (inputs) => layerMapToHeightmap(requireInput(inputs, "heightmap")),
    "bump-map-generator": (inputs, params) => generateBumpMap(requireInput(inputs, "heightmap"), params),
    "roughness-map-generator": (inputs, params) => generateRoughnessMap(requireInput(inputs, "heightmap"), params), "contour-lines": (inputs, params) => contourLines(requireInput(inputs, "heightmap"), params), "gaussian-blur": e0, "normal-map-generator": e1, "terrain-aspect": e2, "gradient-field": e3, "curl-field": e4, "curvature-analysis": e5, "terrain-cavity": e6, "histogram-equalize": e7, "pixelate-field": e8, "directional-blur": e9, "slope": e10, "sharpen": e12, "distance-transform": e13
};
