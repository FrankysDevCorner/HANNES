import { definition as category0_0 } from "../../output/multi-channel-output/definition.js";
import { definition as category0_1 } from "../../output/output/definition.js";
import { definition as category0_2 } from "../../output/seamless-terrain-output/definition.js";
import { definition as category1_0 } from "../../modifiers/crater-stamp/definition.js";
import { definition as category1_1 } from "../../modifiers/crop/definition.js";
import { definition as category1_3 } from "../../modifiers/glacier-carver/definition.js";
import { definition as category1_4 } from "../../modifiers/hydraulic-erosion/definition.js";
import { definition as category1_6 } from "../../modifiers/karst-sinkholes/definition.js";
import { definition as category1_7 } from "../../modifiers/mirror/definition.js";
import { definition as category1_8 } from "../../modifiers/path-carver/definition.js";
import { definition as category1_9 } from "../../modifiers/plateau/definition.js";
import { definition as category1_10 } from "../../modifiers/repeat/definition.js";
import { definition as category1_11 } from "../../modifiers/river-carving/definition.js";
import { definition as category1_12 } from "../../modifiers/river-network/definition.js";
import { definition as category1_13 } from "../../modifiers/sculpt-layer/definition.js";
import { definition as category1_14 } from "../../modifiers/seamless-terrain/definition.js";
import { definition as category1_15 } from "../../modifiers/spatial-transform/definition.js";
import { definition as category1_16 } from "../../modifiers/spatial-warp/definition.js";
import { definition as category1_17 } from "../../modifiers/terrace/definition.js";
import { definition as category1_18 } from "../../modifiers/thermal-erosion/definition.js";
import { definition as category1_19 } from "../../modifiers/transform/definition.js";
import { definition as category1_20 } from "../../modifiers/vector-warp/definition.js";
import { definition as category2_0 } from "../../other/reroute-heightmap/definition.js";
import { definition as category2_1 } from "../../other/reroute-material/definition.js";
import { definition as category2_2 } from "../../other/reroute-vector-field/definition.js";
import { definition as simpleOutputDefinition } from "../../output/terrain-output-simple/definition.js";
import { definition as materialOutputDefinition } from "../../output/terrain-output-material/definition.js";
import { execute as materialOutputExecute } from "../../output/terrain-output-material/implementation.js";
const category0 = [category0_0, category0_1, category0_2, simpleOutputDefinition, materialOutputDefinition];
const category1 = [
  category1_0,
  category1_1,
  category1_3,
  category1_4,
  category1_6,
  category1_7,
  category1_8,
  category1_9,
  category1_10,
  category1_11,
  category1_12,
  category1_13,
  category1_14,
  category1_15,
  category1_16,
  category1_17,
  category1_18,
  category1_19,
  category1_20
];
const category2 = [category2_0, category2_1, category2_2];
const categoryDefinitions = new Map([...category0, ...category1, ...category2].map(def => [def.type, def]));
/** Output, seamless terrain and reroute nodes. */
import { requireInput } from "./require-input.js";
import { applyMaterialData } from "../../materials/material-apply/implementation.js";
import { terrainOutputPreview } from "./terrain-output-preview.js";
const seamlessTerrainOutput = {
  type: "seamless-terrain-output",
  label: "Seamless Terrain Output",
  category: "Output",
  description:
    "Generate and preview a square terrain tile grid from the upstream graph. Right-click Export to download the final mosaic and its tiles. Continuous mode evaluates the whole terrain once, so tiles join without seams; feature density grows with the grid (one tile's worth of features per cell). Blend Width and Interpolation then only affect Wrap Outer Edges.",
  inputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
  outputs: [],
  parameters: [
    { id: "gridSize", label: "Tile Grid Size", type: "integer", default: 1, min: 1, max: 16 },
    {
      id: "mode",
      label: "Tile Mode",
      type: "enum",
      default: "Continuous",
      options: ["Continuous", "Independent tiles (legacy)"],
    },
    { id: "blendWidth", label: "Blend Width (%)", type: "number", default: 10, min: 1, max: 25 },
    { id: "wrapOuterEdges", label: "Wrap Outer Edges", type: "boolean", default: false },
    {
      id: "interpolation",
      label: "Interpolation",
      type: "enum",
      default: "Adaptive (legacy)",
      options: ["Adaptive (legacy)", "Hermite", "Poisson Blending", "Multi-Band Blending"],
    },
  ],
};
const seamlessTerrain = {
  ...seamlessTerrainOutput,
  type: "seamless-terrain",
  label: "Seamless Terrain",
  category: "Modify",
  description:
    "Expand upstream heightmaps into a terrain grid. Continuous mode evaluates the whole terrain once, so tiles join without seams; feature density grows with the grid.",
  outputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
};
const rerouteTypes = ["heightmap", "vector-field", "material"];
const rerouteDefinitions = rerouteTypes.map((type) => ({
  type: `reroute-${type}`,
  label: `Reroute (${type})`,
  category: "Other",
  description: "Pass data through unchanged when enabled; disconnect the output when disabled.",
  inputs: [{ id: "in", label: "In", type }],
  outputs: [{ id: "out", label: "Out", type }],
  parameters: [{ id: "enabled", label: "Connection enabled", type: "boolean", default: true }],
}));
export const definitions = ["multi-channel-output", "output", "terrain-output-simple", "terrain-output-material", "seamless-terrain-output", "seamless-terrain", "reroute-heightmap", "reroute-vector-field", "reroute-material"].map(type => categoryDefinitions.get(type));

export const executors = {
  "multi-channel-output": (inputs) => ({
    terrain: inputs.terrain ?? null,
    river: inputs.river ?? null,
    sediment: inputs.sediment ?? null,
    erosion: inputs.erosion ?? null,
    flow: inputs.flow ?? null,
  }),
  "seamless-terrain": (inputs) => requireInput(inputs, "heightmap"),
  "seamless-terrain-output": (inputs) => requireInput(inputs, "heightmap"),
  output: (inputs) => terrainOutputPreview(inputs, applyMaterialData),
  "terrain-output-simple": (inputs) => requireInput(inputs, "heightmap"),
  "terrain-output-material": materialOutputExecute,
  ...Object.fromEntries(
    rerouteTypes.map((type) => [`reroute-${type}`, (inputs) => requireInput(inputs, "in")]),
  ),
};
