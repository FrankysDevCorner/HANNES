export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  type: "pbr-material-layers",
  label: "PBR Material Layers",
  category: "Advanced Materials",
  description: "Assign a Library PBR Set to each elevation layer. Height values are not modified; material data stays available to downstream nodes.",
  inputs: [{ id: "heightmap", label: "Heightmap", type: "heightmap" }],
  outputs: [
    { id: "heightmap", label: "PBR terrain", type: "heightmap" },
    { id: "material", label: "Material data", type: "material" },
  ],
  parameters: [],
};
