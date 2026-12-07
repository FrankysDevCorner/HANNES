export const definition = {
  native: { category: "C", implemented: true, generator: false },
  type: "field-interference", label: "Field Interference", category: "Compositing",
  description: "Combine two scalar fields using constructive/destructive wave interference, beating or phase modulation.",
  inputs: [{id:"a",label:"Field A",type:"heightmap"},{id:"b",label:"Field B",type:"heightmap"}],
  outputs: [{id:"heightmap",label:"Heightmap",type:"heightmap"}],
  parameters: [
    {id:"mode",label:"Mode",type:"enum",default:"interference",options:["interference","beats","phase"]},
    {id:"frequency",label:"Frequency",type:"number",default:4,min:0.1,max:32},
    {id:"phase",label:"Phase (degrees)",type:"number",default:0,min:-180,max:180},
    {id:"mix",label:"Blend",type:"number",default:1,min:0,max:1},
    {id:"amplitude",label:"Amplitude",type:"number",default:0.5,min:0,max:2}
  ]
};
