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
import { definition as category1_0 } from "../../math-values/curve-remap/definition.js";
import { definition as category1_1 } from "../../math-values/math-expression/definition.js";
import { definition as category1_4 } from "../../math-values/remap/definition.js";
import { definition as category1_5 } from "../../math-values/vector-magnitude/definition.js";
const category0 = [
  category0_0,
  category0_1,
  category0_3,
  category0_4,
  category0_6,
  category0_7,
  category0_8,
  category0_9,
  category0_10,
  category0_11,
  category0_12,
  category0_13,
  category0_14,
  category0_15,
  category0_16,
  category0_17,
  category0_18,
  category0_19,
  category0_20
];
const category1 = [category1_0, category1_1, category1_4, category1_5];
const categoryDefinitions = new Map([...category0, ...category1].map(def => [def.type, def]));
/** Geometry and range transforms: transform, normalize, remap and the spatial modifiers. */
import { spatialModify } from "../algorithms/modifiers/spatial-modifiers.js";
import { transformHeightmap } from "../algorithms/modifiers/transform.js";
import { rangeRemap } from "../algorithms/modifiers/range-remap.js";
import { requireInput } from "./require-input.js";
const spatialNumber = (id, label, defaultValue, min, max, step = 0.01) => ({
  id,
  label,
  type: "number",
  default: defaultValue,
  min,
  max,
  step,
});
const boundary = {
  id: "boundary",
  label: "Boundary",
  type: "enum",
  default: "Clamp",
  options: ["Clamp", "Repeat", "Mirror"],
};
const spatialDefs = [
  [
    "spatial-transform",
    "Spatial Transform",
    "Rotate, scale and translate terrain coordinates.",
    [
      spatialNumber("rotation", "Rotation (degrees)", 0, -180, 180, 1),
      spatialNumber("zoom", "Scale", 1, 0.1, 5),
      spatialNumber("translateX", "Translate X", 0, -1, 1),
      spatialNumber("translateY", "Translate Y", 0, -1, 1),
      boundary,
    ],
  ],
  [
    "mirror",
    "Mirror",
    "Flip the terrain horizontally or vertically.",
    [
      {
        id: "axis",
        label: "Axis",
        type: "enum",
        default: "Horizontal",
        options: ["Horizontal", "Vertical", "Both"],
      },
    ],
  ],
  [
    "repeat",
    "Repeat",
    "Repeat terrain within the current canvas.",
    [
      { id: "countX", label: "Repeat X", type: "integer", default: 2, min: 1, max: 16 },
      { id: "countY", label: "Repeat Y", type: "integer", default: 2, min: 1, max: 16 },
      { id: "mirrored", label: "Mirrored repeat", type: "boolean", default: false },
    ],
  ],
  [
    "crop",
    "Crop",
    "Select a region and resample it to the current canvas resolution.",
    [
      spatialNumber("startX", "Start X", 0, 0, 1),
      spatialNumber("startY", "Start Y", 0, 0, 1),
      spatialNumber("cropWidth", "Width", 1, 0.01, 1),
      spatialNumber("cropHeight", "Height", 1, 0.01, 1),
    ],
  ],
  [
    "spatial-warp",
    "Warp",
    "Distort terrain coordinates using deterministic noise.",
    [
      spatialNumber("amount", "Amount", 0.1, 0, 1),
      spatialNumber("frequency", "Frequency", 4, 0.1, 64),
      { id: "seed", label: "Seed", type: "integer", default: 42, min: 0, max: 2147483647 },
      boundary,
    ],
  ],
];
const spatialDefinitions = spatialDefs.map(([type, label, description, parameters]) => ({
  type,
  label,
  description,
  category: "Modify",
  inputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
  outputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
  parameters,
}));
export const definitions = ["transform", "remap", "spatial-transform", "mirror", "repeat", "crop", "spatial-warp"].map(type => categoryDefinitions.get(type));

export const executors = {
  transform: (inputs, parameters) =>
    transformHeightmap(requireInput(inputs, "heightmap"), parameters),
  remap: (inputs, parameters) => rangeRemap(requireInput(inputs, "heightmap"), { mode: "automatic", ...parameters }),
  ...Object.fromEntries(
    spatialDefs.map(([type]) => [
      type,
      (inputs, params) => spatialModify(requireInput(inputs, "heightmap"), type, params),
    ]),
  ),
};
