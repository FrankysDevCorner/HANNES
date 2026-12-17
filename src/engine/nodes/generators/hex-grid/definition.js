// A resolution-independent regular hexagonal raster generator.
export const definition = {
  native: { category: "A", implemented: true, generator: true },
  type: "hex-grid",
  label: "Hex Grid Generator",
  category: "Generators",
  description: "Generate regular hexagonal cells with seeded elevations and complementary border and interior masks.",
  inputs: [],
  outputs: [
    { id: "heightmap", label: "Heightmap", type: "heightmap" },
    { id: "border", label: "Border Mask", type: "heightmap" },
    { id: "cell", label: "Cell Mask", type: "heightmap" }
  ],
  parameters: [
    { id: "resolution", label: "Resolution", type: "integer", default: 256, min: 2, max: 4096 },
    { id: "seed", label: "Seed", type: "integer", default: 42, min: 0, max: 2147483647 },
    { id: "cells", label: "Cells across", type: "integer", default: 10, min: 1, max: 128 },
    { id: "orientation", label: "Orientation", type: "enum", default: "Pointy top", options: ["Pointy top", "Flat top"] },
    { id: "heightVariation", label: "Height variation", type: "number", default: 0.65, min: 0, max: 1 },
    { id: "borderWidth", label: "Border width (%)", type: "number", default: 6, min: 0, max: 40 }
  ]
};
