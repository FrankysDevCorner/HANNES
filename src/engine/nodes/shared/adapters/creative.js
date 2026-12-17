import { definition as reactionDiffusionDefinition } from "../../generators/reaction-diffusion/definition.js";
import { definition as voronoiDefinition } from "../../generators/voronoi/definition.js";
import { definition as craterFieldDefinition } from "../../generators/crater-field/definition.js";
import { definition as dunesDefinition } from "../../generators/dunes/definition.js";
import { definition as radialWavesDefinition } from "../../generators/radial-waves/definition.js";
import { definition as tectonicPlatesDefinition } from "../../generators/tectonic-plates/definition.js";
import { definition as strataDefinition } from "../../generators/strata/definition.js";
import { definition as shapeDefinition } from "../../generators/shape/definition.js";
import { definition as curveRemapDefinition } from "../../math-values/curve-remap/definition.js";
import { definition as curvatureAnalysisDefinition } from "../../filters/curvature-analysis/definition.js";
import { definition as terrainCavityDefinition } from "../../filters/terrain-cavity/definition.js";
import { definition as histogramEqualizeDefinition } from "../../filters/histogram-equalize/definition.js";
import { definition as pixelateFieldDefinition } from "../../filters/pixelate-field/definition.js";
import { definition as directionalBlurDefinition } from "../../filters/directional-blur/definition.js";
import { definition as heightBandMaskDefinition } from "../../masks/height-band-mask/definition.js";
import { definition as slopeMaskDefinition } from "../../masks/slope-mask/definition.js";
import { definition as slopeDefinition } from "../../filters/slope/definition.js";
import { definition as sharpenDefinition } from "../../filters/sharpen/definition.js";
import { definition as distanceTransformDefinition } from "../../filters/distance-transform/definition.js";
import { definition as riverCarvingDefinition } from "../../modifiers/river-carving/definition.js";
import { definition as domainWarpDefinition } from "../../compositing/domain-warp/definition.js";
import { definition as heightSelectDefinition } from "../../compositing/height-select/definition.js";
import { definition as slopeBlendDefinition } from "../../compositing/slope-blend/definition.js";
import { definition as faultLinesDefinition } from "../../generators/fault-lines/definition.js";
/** Creative nodes from creative-library.js; Fault Lines is extended with an optional terrain input. */
import { tiledGenerator } from "../algorithms/seamless/tile-mosaic.js";
import { overlayFaults } from "../algorithms/modifiers/fault-overlay.js";
import { creativeDefinitions, creativeExecutors } from "./creative-library.js";
import { requireInput } from "./require-input.js";
export const definitions = [
  reactionDiffusionDefinition,
  voronoiDefinition,
  craterFieldDefinition,
  dunesDefinition,
  radialWavesDefinition,
  tectonicPlatesDefinition,
  strataDefinition,
  shapeDefinition,
  curveRemapDefinition,
  curvatureAnalysisDefinition,
  terrainCavityDefinition,
  histogramEqualizeDefinition,
  pixelateFieldDefinition,
  directionalBlurDefinition,
  heightBandMaskDefinition,
  slopeMaskDefinition,
  slopeDefinition,
  sharpenDefinition,
  distanceTransformDefinition,
  riverCarvingDefinition,
  domainWarpDefinition,
  heightSelectDefinition,
  slopeBlendDefinition,
  faultLinesDefinition
];

export const executors = {
  ...Object.fromEntries(
    Object.entries(creativeExecutors).map(([type, execute]) => [
      type,
      (inputs, parameters) => {
        const definition = creativeDefinitions.find((item) => item.type === type);
        for (const port of definition.inputs) if (!port.optional) requireInput(inputs, port.id);
        if (type === "fault-lines") {
          const field = execute(inputs, {
            ...parameters,
            ...(inputs.heightmap ? { resolution: inputs.heightmap.width } : {}),
          });
          return overlayFaults(field, inputs.heightmap, parameters);
        }
        if (type === "shape")
          return tiledGenerator((tileParameters) => execute(inputs, tileParameters), {
            seeded: false,
          })(parameters);
        return execute(inputs, parameters);
      },
    ]),
  ),
};
