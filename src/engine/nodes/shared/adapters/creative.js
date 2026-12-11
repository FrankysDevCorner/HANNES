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
import { definition as category1_0 } from "../../math-values/curve-remap/definition.js";
import { definition as category1_1 } from "../../math-values/math-expression/definition.js";
import { definition as category1_4 } from "../../math-values/remap/definition.js";
import { definition as category1_5 } from "../../math-values/vector-magnitude/definition.js";
import { definition as category2_0 } from "../../filters/curl-field/definition.js";
import { definition as category2_1 } from "../../filters/curvature-analysis/definition.js";
import { definition as category2_2 } from "../../filters/directional-blur/definition.js";
import { definition as category2_3 } from "../../filters/distance-transform/definition.js";
import { definition as category2_5 } from "../../filters/gaussian-blur/definition.js";
import { definition as category2_6 } from "../../filters/gradient-field/definition.js";
import { definition as category2_7 } from "../../filters/histogram-equalize/definition.js";
import { definition as category2_8 } from "../../filters/normal-map-generator/definition.js";
import { definition as category2_9 } from "../../filters/pixelate-field/definition.js";
import { definition as category2_10 } from "../../filters/sharpen/definition.js";
import { definition as category2_11 } from "../../filters/slope/definition.js";
import { definition as category2_12 } from "../../filters/terrain-aspect/definition.js";
import { definition as category2_13 } from "../../filters/terrain-cavity/definition.js";
import { definition as category3_0 } from "../../masks/combine-masks/definition.js";
import { definition as category3_1 } from "../../masks/height-band-mask/definition.js";
import { definition as category3_2 } from "../../compositing/height-select/definition.js";
import { definition as category3_4 } from "../../masks/material-mask/definition.js";
import { definition as category3_5 } from "../../masks/radial-mask/definition.js";
import { definition as category3_6 } from "../../masks/slope-mask/definition.js";
import { definition as category3_7 } from "../../masks/threshold-mask/definition.js";
import { definition as category4_0 } from "../../modifiers/crater-stamp/definition.js";
import { definition as category4_1 } from "../../modifiers/crop/definition.js";
import { definition as category4_3 } from "../../modifiers/glacier-carver/definition.js";
import { definition as category4_4 } from "../../modifiers/hydraulic-erosion/definition.js";
import { definition as category4_6 } from "../../modifiers/karst-sinkholes/definition.js";
import { definition as category4_7 } from "../../modifiers/mirror/definition.js";
import { definition as category4_8 } from "../../modifiers/path-carver/definition.js";
import { definition as category4_9 } from "../../modifiers/plateau/definition.js";
import { definition as category4_10 } from "../../modifiers/repeat/definition.js";
import { definition as category4_11 } from "../../modifiers/river-carving/definition.js";
import { definition as category4_12 } from "../../modifiers/river-network/definition.js";
import { definition as category4_13 } from "../../modifiers/sculpt-layer/definition.js";
import { definition as category4_14 } from "../../modifiers/seamless-terrain/definition.js";
import { definition as category4_15 } from "../../modifiers/spatial-transform/definition.js";
import { definition as category4_16 } from "../../modifiers/spatial-warp/definition.js";
import { definition as category4_17 } from "../../modifiers/terrace/definition.js";
import { definition as category4_18 } from "../../modifiers/thermal-erosion/definition.js";
import { definition as category4_19 } from "../../modifiers/transform/definition.js";
import { definition as category4_20 } from "../../modifiers/vector-warp/definition.js";
import { definition as category5_0 } from "../../compositing/combine/definition.js";
import { definition as category5_2 } from "../../compositing/domain-warp/definition.js";
import { definition as category5_3 } from "../../compositing/masked-blend/definition.js";
import { definition as category5_4 } from "../../compositing/slope-blend/definition.js";
const category0 = [category0_0, category0_1, category0_2, category0_3, category0_4, category0_5, category0_6, category0_7, category0_8, category0_9, category0_10, category0_11, category0_12, category0_13];
const category1 = [category1_0, category1_1, category1_4, category1_5];
const category2 = [category2_0, category2_1, category2_2, category2_3, category2_5, category2_6, category2_7, category2_8, category2_9, category2_10, category2_11, category2_12, category2_13];
const category3 = [category3_0, category3_1, category3_2, category3_4, category3_5, category3_6, category3_7];
const category4 = [
  category4_0,
  category4_1,
  category4_3,
  category4_4,
  category4_6,
  category4_7,
  category4_8,
  category4_9,
  category4_10,
  category4_11,
  category4_12,
  category4_13,
  category4_14,
  category4_15,
  category4_16,
  category4_17,
  category4_18,
  category4_19,
  category4_20
];
const category5 = [category5_0, category5_2, category5_3, category5_4];
const categoryDefinitions = new Map([...category0, ...category1, ...category2, ...category3, ...category4, ...category5].map(def => [def.type, def]));
/** Creative nodes from creative-library.js; Fault Lines is extended with an optional terrain input. */
import { tiledGenerator } from "../algorithms/seamless/tile-mosaic.js";
import { overlayFaults } from "../algorithms/modifiers/fault-overlay.js";
import { creativeDefinitions, creativeExecutors } from "./creative-library.js";
import { requireInput } from "./require-input.js";
const originalFault = creativeDefinitions.find((d) => d.type === "fault-lines");
const faultDefinition = {
  ...originalFault,
  inputs: [
    { id: "heightmap", label: "Base terrain (optional)", type: "heightmap", optional: true },
  ],
  outputs: [
    { id: "heightmap", label: "Faulted terrain", type: "heightmap" },
    { id: "faults", label: "Fault influence", type: "heightmap" },
  ],
  parameters: [
    ...originalFault.parameters,
    { id: "blend", label: "Terrain displacement", type: "number", default: 0.65, min: 0, max: 1 },
  ],
  description:
    originalFault.description + " Optional base terrain overlay and separate fault influence mask.",
};

export const definitions = [
  "reaction-diffusion",
  "voronoi",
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
  "slope-mask",
  "slope",
  "sharpen",
  "distance-transform",
  "river-carving",
  "domain-warp",
  "height-select",
  "slope-blend",
  "fault-lines"
].map(type => categoryDefinitions.get(type));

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
