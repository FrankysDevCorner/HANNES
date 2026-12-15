const number = (id, label, value, min = 0, max = 1, step = 0.001) =>
  ({ id, label, type: "number", default: value, min, max, step });

export const definition = {
  type: "building-pad", label: "Building Pad", category: "Game Design",
  native: { category: "A", implemented: true, generator: false },
  description: "Level a rectangular site on a slope. Connect terrain, then choose Place pad in 3D View. Width, length and transition use percentages of the shorter terrain span.",
  inputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
  outputs: [
    { id: "heightmap", label: "Terrain", type: "heightmap" },
    { id: "mask", label: "Pad mask", type: "heightmap" },
  ],
  parameters: [
    { id: "placed", label: "Pad placed", type: "boolean", default: false },
    number("x", "Centre X", 0.5), number("y", "Centre Y", 0.5),
    number("width", "Width (%)", 12, 0.1, 100, 0.1),
    number("length", "Length (%)", 8, 0.1, 100, 0.1),
    number("rotation", "Rotation (°)", 0, -180, 180, 1),
    { id: "target", label: "Target height", type: "enum", options: ["Auto", "Manual"], default: "Auto" },
    number("height", "Height", 0.5, 0, 1, 0.000001),
    number("transition", "Transition (%)", 3, 0, 50, 0.1),
  ],
};
