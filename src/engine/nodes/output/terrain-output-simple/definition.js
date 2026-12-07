export const definition = {
  native: { category: "special", implemented: false, status: "terminal", generator: false },
  type: "terrain-output-simple",
  label: "Terrain Output (Simple)",
  category: "Output",
  description: "Classic terrain output with a single Heightmap input. No PBR map inputs or material routing.",
  inputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
  outputs: [],
  parameters: [],
};
