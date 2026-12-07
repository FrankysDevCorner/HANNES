export const definition = {
  native: { category: "A", implemented: true, generator: false },
  type: "heightmap-to-layer-map", label: "Heightmap to Layer Map", category: "Filters",
  description: "Colorize elevation as a hypsometric map using the standard blue, green, yellow, brown, and white elevation palette.",
  inputs: [{id:"heightmap",label:"Heightmap",type:"heightmap"}],
  outputs: [{id:"heightmap",label:"Layer Map",type:"heightmap"}],
  parameters: []
};
