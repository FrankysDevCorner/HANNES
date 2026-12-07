export const definition = {
  native: { category: "A", implemented: true, generator: true },
  type: "field-painter", label: "Field Painter", category: "Masks",
  description: "Paint heights, masks, material weights or scalar fields. All modes output a scalar heightmap-compatible field. Strokes are stored with the node.",
  inputs: [{ id: "heightmap", label: "Base field (optional)", type: "heightmap", optional: true }],
  outputs: [{ id: "heightmap", label: "Painted field", type: "heightmap" }],
  parameters: [
    { id: "fieldMode", label: "Field type", type: "enum", default: "mask", options: ["height", "mask", "material-weight", "scalar"] },
    { id: "resolution", label: "Resolution (without input)", type: "integer", default: 256, min: 2, max: 4096 },
    { id: "background", label: "Background (without input)", type: "number", default: 0, min: -10, max: 10 },
    { id: "clamp", label: "Clamp to 0–1", type: "boolean", default: true },
    { id: "invert", label: "Invert (0–1)", type: "boolean", default: false },
  ],
};
