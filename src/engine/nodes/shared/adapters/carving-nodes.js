/** Stylized carving nodes: glacier, karst sinkholes, path carver. */
import { pathCarver } from "../../modifiers/path-carver/implementation.js";
import { glacierCarver } from "../../modifiers/glacier-carver/implementation.js";
import { karstSinkholes } from "../../modifiers/karst-sinkholes/implementation.js";
import { requireInput } from "./require-input.js";

export const definitions = [
  {
    type: "glacier-carver",
    label: "Glacier Carver",
    category: "Modify",
    description:
      "Stylized U-shaped glacial valley carved into an existing heightmap; not a physical glacier simulation.",
    inputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
    outputs: [
      { id: "heightmap", label: "Carved terrain", type: "heightmap" },
      { id: "valley", label: "Valley mask", type: "heightmap" },
    ],
    parameters: [
      {
        id: "angle",
        label: "Valley direction (degrees)",
        type: "number",
        default: 25,
        min: 0,
        max: 360,
      },
      { id: "center", label: "Valley offset", type: "number", default: 0.5, min: 0, max: 1 },
      {
        id: "width",
        label: "Valley half-width",
        type: "number",
        default: 0.16,
        min: 0.01,
        max: 0.7,
      },
      { id: "depth", label: "Carving depth", type: "number", default: 0.22, min: 0, max: 1 },
      { id: "flatness", label: "Floor flatness", type: "number", default: 2.5, min: 1, max: 8 },
      { id: "meander", label: "Valley meander", type: "number", default: 0.08, min: 0, max: 0.3 },
      { id: "frequency", label: "Meander frequency", type: "number", default: 1.5, min: 0, max: 8 },
    ],
  },
  {
    type: "karst-sinkholes",
    label: "Karst / Sinkhole",
    category: "Modify",
    description:
      "Seeded stylized dolines carved into incoming terrain. Outputs carved heightmap and sinkhole influence mask; no underground caves.",
    inputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
    outputs: [
      { id: "heightmap", label: "Karst terrain", type: "heightmap" },
      { id: "sinkholes", label: "Sinkhole mask", type: "heightmap" },
    ],
    parameters: [
      { id: "seed", label: "Seed", type: "integer", default: 42, min: 0, max: 2147483647 },
      { id: "count", label: "Sinkhole count", type: "integer", default: 12, min: 1, max: 100 },
      {
        id: "radius",
        label: "Sinkhole radius",
        type: "number",
        default: 0.07,
        min: 0.005,
        max: 0.5,
      },
      { id: "depth", label: "Sinkhole depth", type: "number", default: 0.25, min: 0, max: 1 },
      {
        id: "irregularity",
        label: "Edge irregularity",
        type: "number",
        default: 0.35,
        min: 0,
        max: 1,
      },
      { id: "rim", label: "Raised rim", type: "number", default: 0.15, min: 0, max: 1 },
    ],
  },
  {
    type: "path-carver",
    label: "Path Carver",
    category: "Modify",
    description:
      "Carve a controllable three-point curved road, trail or channel corridor into an existing heightmap; separate path influence mask. No interactive path editor.",
    inputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
    outputs: [
      { id: "heightmap", label: "Carved terrain", type: "heightmap" },
      { id: "path", label: "Path mask", type: "heightmap" },
    ],
    parameters: [
      { id: "startX", label: "Start X", type: "number", default: 0.1, min: 0, max: 1 },
      { id: "startY", label: "Start Y", type: "number", default: 0.25, min: 0, max: 1 },
      { id: "midX", label: "Control X", type: "number", default: 0.5, min: 0, max: 1 },
      { id: "midY", label: "Control Y", type: "number", default: 0.6, min: 0, max: 1 },
      { id: "endX", label: "End X", type: "number", default: 0.9, min: 0, max: 1 },
      { id: "endY", label: "End Y", type: "number", default: 0.3, min: 0, max: 1 },
      {
        id: "width",
        label: "Path half-width",
        type: "number",
        default: 0.035,
        min: 0.002,
        max: 0.5,
      },
      { id: "depth", label: "Cut depth", type: "number", default: 0.12, min: 0, max: 1 },
      {
        id: "flatten",
        label: "Corridor flattening",
        type: "number",
        default: 0.65,
        min: 0,
        max: 1,
      },
      { id: "shoulder", label: "Shoulder falloff", type: "number", default: 0.65, min: 0, max: 1 },
    ],
  },
];

export const executors = {
  "glacier-carver": (inputs, params) => glacierCarver(requireInput(inputs, "heightmap"), params),
  "karst-sinkholes": (inputs, params) => karstSinkholes(requireInput(inputs, "heightmap"), params),
  "path-carver": (inputs, params) => pathCarver(requireInput(inputs, "heightmap"), params),
};
