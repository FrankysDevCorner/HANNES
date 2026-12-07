export const definition = {
  native: { category: "A", implemented: true, generator: false },
  type: "layer-map-to-heightmap", label: "Layer Map to Heightmap", category: "Filters",
  description: "Convert a hypsometric color layer map back to elevation values. Works with maps created by Heightmap to Layer Map.",
  inputs: [{id:"heightmap",label:"Layer Map",type:"heightmap"}],
  outputs: [{id:"heightmap",label:"Heightmap",type:"heightmap"}],
  parameters: []
};
