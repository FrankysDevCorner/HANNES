export const definition = {
  native: { category: "A", implemented: true, generator: false },
  type: "contour-lines", label: "Contour Lines", category: "Filters",
  description: "Generate a contour-line mask and colorized elevation bands for topographic map previews and exports.",
  inputs: [{id:"heightmap",label:"Heightmap",type:"heightmap"}],
  outputs: [{id:"heightmap",label:"Contour lines",type:"heightmap"},{id:"bands",label:"Elevation bands",type:"heightmap"}],
  parameters: [
    {id:"levels",label:"Contour levels",type:"integer",default:12,min:2,max:128,step:1},
    {id:"thickness",label:"Line thickness",type:"number",default:0.08,min:0.01,max:0.49},
    {id:"offset",label:"Elevation offset",type:"number",default:0,min:-1,max:1}
  ]
};
