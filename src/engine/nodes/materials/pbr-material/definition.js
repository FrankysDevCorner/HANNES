/** Bundle PBR maps without altering the terrain geometry. */
export const definition = {
  native: { category: "C", implemented: false, status: "special", generator: false },
  type: "pbr-material", label: "PBR Material", category: "Advanced Materials",
  description: "Bundle optional Albedo, Normal, Bump and Roughness maps into one material connection.",
  inputs: [
    { id: "albedo", label: "Albedo / Textured Terrain", type: "heightmap", optional: true },
    { id: "normal", label: "Normal Map", type: "heightmap", optional: true },
    { id: "bump", label: "Bump Map", type: "heightmap", optional: true },
    { id: "roughness", label: "Roughness Map", type: "heightmap", optional: true },
  ],
  outputs: [{ id: "material", label: "PBR Material", type: "material" }],
  parameters: [],
};
