import { definition as hydraulicDefinition } from "../../modifiers/hydraulic-erosion/definition.js";
/** Erosion and river nodes. */
import { riverNetwork } from "../algorithms/erosion/rivers.js";
import {
  thermalErosion,
  hydraulicErosionSimulation,
} from "../../modifiers/hydraulic-erosion/implementation.js";
import { requireInput } from "./require-input.js";

export const definitions = [
  {
    type: "thermal-erosion",
    label: "Thermal Erosion",
    category: "Modify",
    description: "Simulate gradual downhill redistribution of loose terrain material.",
    inputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
    outputs: [{ id: "heightmap", label: "Eroded terrain", type: "heightmap" }],
    parameters: [
      { id: "iterations", label: "Iterations", type: "integer", default: 15, min: 1, max: 200 },
      { id: "strength", label: "Strength", type: "number", default: 0.65, min: 0, max: 1 },
      { id: "talus", label: "Talus threshold", type: "number", default: 0.005, min: 0, max: 1 },
    ],
  },
  hydraulicDefinition,
  {
    type: "river-network",
    label: "River Network",
    category: "Modify",
    description:
      "Extract D8 downhill drainage, upstream catchment accumulation, river channels, proximity-based moisture and optionally carved beds. Local depressions are sinks; no depression filling or physical water simulation.",
    inputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
    outputs: [
      { id: "heightmap", label: "Carved terrain", type: "heightmap" },
      { id: "rivers", label: "River mask", type: "heightmap" },
      { id: "moisture", label: "Moisture mask", type: "heightmap" },
      { id: "accumulation", label: "Catchment accumulation", type: "heightmap" },
      { id: "flow", label: "Downhill direction", type: "vector-field" },
    ],
    parameters: [
      { id: "threshold", label: "River threshold", type: "number", default: 0.55, min: 0, max: 1 },
      { id: "depth", label: "Carving depth", type: "number", default: 0.04, min: 0, max: 1 },
      {
        id: "width",
        label: "Channel radius (pixels)",
        type: "integer",
        default: 1,
        min: 0,
        max: 16,
      },
      {
        id: "moistureRadius",
        label: "Moisture radius (pixels)",
        type: "integer",
        default: 8,
        min: 0,
        max: 64,
      },
      { id: "bankShape", label: "Riverbank shape", type: "number", default: 1, min: 0.25, max: 4 },
    ],
  },
];

export const executors = {
  "thermal-erosion": (inputs, parameters) =>
    thermalErosion(requireInput(inputs, "heightmap"), parameters),
  "hydraulic-erosion": (inputs, parameters) => {
    const source = requireInput(inputs, "heightmap");
    const result = hydraulicErosionSimulation(source, parameters);
    const loss = new Float32Array(source.data.length);
    const gain = new Float32Array(source.data.length);
    for (let i = 0; i < loss.length; i++) {
      const delta = result.heightmap.data[i] - source.data[i];
      loss[i] = Math.max(0, -delta);
      gain[i] = Math.max(0, delta);
    }
    const field = (data, kind) => ({width: source.width, height: source.height, data, metadata: {...result.heightmap.metadata, kind}});
    return {...result, netErosion: field(loss, "net-erosion"), netDeposition: field(gain, "net-deposition")};
  },
  "river-network": (inputs, params) => riverNetwork(requireInput(inputs, "heightmap"), params),
};
