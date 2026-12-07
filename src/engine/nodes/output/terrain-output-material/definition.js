/** Separate terminal: legacy Terrain Output is unchanged. */
export const definition = {
  native: { category: "C", implemented: false, status: "terminal", generator: false },
  type: "terrain-output-material", label: "Terrain Output (Material)", category: "Output",
  description: "Preview and export terrain using a Heightmap and a PBR Material bundle.",
  inputs: [
    { id: "heightmap", label: "Heightmap", type: "heightmap" },
    { id: "material", label: "PBR Material", type: "material", optional: true },
  ],
  outputs: [], parameters: [],
};
