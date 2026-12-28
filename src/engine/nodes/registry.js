/**
 * HANNES engine — operation registry.
 *
 * Adapter between engine functions and the node system. Node definitions are
 * data-driven (type, ports, parameters); execution is delegated to the small,
 * pure engine modules. Each topic module in this folder exports
 * `definitions` and `executors`.
 *
 * No editor, DOM, canvas, or Three.js dependencies belong here.
 */
import { resolutionParameters, alignNodeInputs, resolveGeneratedOutputs } from "../resolution/node-resolution-policy.js";
import { applySliderProfiles } from "./shared/adapters/slider-profiles.js";
import * as gameDesign from "./game-design/index.js";
import * as generators from "./generators/index.js";
import * as modifiers from "./modifiers/index.js";
import * as math_values from "./math-values/index.js";
import * as filters from "./filters/index.js";
import * as masks from "./masks/index.js";
import * as materials from "./materials/index.js";
import * as compositing from "./compositing/index.js";
import * as output from "./output/index.js";
import * as other from "./other/index.js";
// Preserve the historical registry order for serialized projects and UI consumers.
const operationTypeOrder = [
    "noise",
    "script-heightmap",
    "spherical-map",
    "image-to-heightmap",
    "image-guided-terrain",
    "color-region-extractor",
    "island-archipelago",
    "ridged-mountains",
    "math-expression",
    "volcano",
    "radial-mask",
    "threshold-mask",
    "combine",
    "masked-blend",
    "combine-masks",
    "transform",
    "remap",
    "spatial-transform",
    "mirror",
    "repeat",
    "crop",
    "spatial-warp",
    "geological-forces",
    "geological-evolution",
    "reality-fracture",
    "inverse-erosion",
    "repulsive-craters",
    "terrain-ecosystem",
    "plateau",
    "crater-stamp",
    "gaussian-blur",
    "terrace",
    "normal-map-generator",
    "bump-map-generator",
    "roughness-map-generator",
    "sculpt-layer",
    "mask-painter",
    "spline",
    "field-painter",
    "terrain-aspect",
    "thermal-erosion",
    "hydraulic-erosion",
    "river-network",
    "glacier-carver",
    "karst-sinkholes",
    "path-carver",
    "directional-field",
    "gradient-field",
    "curl-field",
    "vector-warp",
    "vector-magnitude",
    "height-material-layers",
    "pbr-material-layers",
    "procedural-material-distribution",
    "material-extract",
    "material-apply",
    "texture-projection",
    "material-merge",
    "biome-material-blend",
    "pbr-material",
    "material-mask",
    "reaction-diffusion",
    "voronoi",
    "hex-grid",
    "crater-field",
    "dunes",
    "radial-waves",
    "tectonic-plates",
    "strata",
    "shape",
    "curve-remap",
    "curvature-analysis",
    "terrain-cavity",
    "histogram-equalize",
    "pixelate-field",
    "directional-blur",
    "height-band-mask",
    "biome-designer",
    "slope-mask",
    "slope",
    "contour-lines",
    "sharpen",
    "distance-transform",
    "river-carving",
    "domain-warp",
    "field-interference",
    "height-select",
    "slope-blend",
    "fault-lines",
    "multi-channel-output",
    "output",
    "terrain-output-simple",
    "terrain-output-material",
    "seamless-terrain-output",
    "seamless-terrain",
    "reroute-heightmap",
    "reroute-vector-field",
    "reroute-material",
    "resolution-resample",
    "terrain-composer", "world", "mesa", "badlands", "alluvial-fan", "river-delta", "sediment-deposition", "fjord", "atoll-archipelago", "coastal-erosion", "alien-terrain", "crystal-landscape", "reality-warp", "material-definition", "material-blend", "advanced-biome-designer",
    "heightmap-to-layer-map", "layer-map-to-heightmap", "stylized-material", "voxel-terrain", "building-pad", "road-path", "river-path", "exclusion-zone", "bridge-anchors", "settlement", "settlement-layout", "water-body", "vegetation", "player-spawn", "asset-placement"
];
const nodeModules = [generators, modifiers, math_values, filters, masks, materials, compositing, output, other, gameDesign];
const rawDefinitions = nodeModules.flatMap((module) => module.definitions).map(def => ({...def, parameters: resolutionParameters(def)}));
const definitionsByType = new Map(rawDefinitions.map((definition) => [definition.type, definition]));
if (definitionsByType.size !== operationTypeOrder.length || rawDefinitions.length !== operationTypeOrder.length ||
    operationTypeOrder.some((type) => !definitionsByType.has(type))) {
    throw new Error("Node category registry mismatch: missing or duplicate operation type");
}
const definitions = operationTypeOrder.map((type) => ({ ...definitionsByType.get(type) }));
applySliderProfiles(definitions);
const executors = Object.assign({}, ...nodeModules.map((module) => module.executors));
export function getNativeDefinition(type) {
    return definitionsByType.get(type);
}
export function listOperations() {
    return definitions.map((definition) => ({
        ...definition,
        native: { ...definition.native },
        inputs: definition.inputs.map((port) => ({ ...port })),
        outputs: definition.outputs.map((port) => ({ ...port })),
        parameters: definition.parameters.map((parameter) => ({
            ...parameter,
            ...(parameter.type === "points" ? {default: []} : {}),
            ...(parameter.options ? { options: [...parameter.options] } : {}),
        })),
    }));
}
export function getOperation(type) {
    const definition = definitions.find((item) => item.type === type);
    if (!definition)
        throw new RangeError(`unknown operation type: ${type}`);
    return listOperations().find((item) => item.type === type);
}
/**
 * Execute an engine operation using named input ports and parameters.
 * This function is intentionally graph-agnostic: a future graph evaluator
 * can call it after resolving its connections.
 */
export function executeOperation(type, inputs = {}, parameters = {}) {
    const execute = executors[type];
    if (!execute)
        throw new RangeError(`unknown operation type: ${type}`);
    if (!inputs || typeof inputs !== "object" || Array.isArray(inputs)) {
        throw new TypeError("inputs must be an object keyed by input port id");
    }
    if (!parameters || typeof parameters !== "object" || Array.isArray(parameters)) {
        throw new TypeError("parameters must be an object");
    }
    return resolveGeneratedOutputs(type, execute(alignNodeInputs(type, inputs, parameters), parameters), parameters);
}
