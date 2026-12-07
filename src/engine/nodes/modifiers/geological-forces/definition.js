export const definition = {
  native: { category: "A", implemented: true, generator: false },
  type: "geological-forces", label: "Geological Forces", category: "Modifiers",
  description: "Stylized geological deformation of an existing heightmap; not a physical tectonics simulation.",
  inputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
  outputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
  parameters: [
    { id: "mode", label: "Force", type: "enum", default: "Compression", options: ["Compression", "Extension", "Shear", "Uplift", "Subsidence"] },
    { id: "strength", label: "Strength", type: "number", default: 0.35, min: 0, max: 1, step: 0.01 },
    { id: "direction", label: "Direction (degrees)", type: "number", default: 0, min: -180, max: 180, step: 1 },
    { id: "centerX", label: "Center X", type: "number", default: 0.5, min: 0, max: 1, step: 0.01 },
    { id: "centerY", label: "Center Y", type: "number", default: 0.5, min: 0, max: 1, step: 0.01 },
    { id: "width", label: "Influence width", type: "number", default: 0.3, min: 0.01, max: 1, step: 0.01 },
    { id: "folds", label: "Fold count", type: "integer", default: 4, min: 1, max: 20 },
  ],
};
