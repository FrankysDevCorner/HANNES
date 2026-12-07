export const definition = {
  native: { category: "A", implemented: true, generator: false },
  type: "reality-fracture", label: "Reality Fracture", category: "Modifiers",
  description: "Split and displace terrain along deterministic mathematical fracture zones.",
  inputs: [{id:"heightmap",label:"Heightmap",type:"heightmap"}],
  outputs: [{id:"heightmap",label:"Heightmap",type:"heightmap"}],
  parameters: [
    {id:"seed",label:"Seed",type:"integer",default:42,min:1,max:99999},
    {id:"fractures",label:"Fracture zones",type:"integer",default:5,min:1,max:24},
    {id:"strength",label:"Displacement",type:"number",default:0.35,min:0,max:1,step:0.01},
    {id:"sharpness",label:"Edge sharpness",type:"number",default:0.8,min:0,max:1,step:0.01},
    {id:"uplift",label:"Block uplift",type:"number",default:0.18,min:0,max:1,step:0.01}
  ]
};
