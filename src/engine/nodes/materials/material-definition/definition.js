export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  type: "material-definition", label: "Material Definition", category: "Materials",
  description: "Define a uniform material on the incoming terrain without changing geometry or resolution.",
  inputs: [{id:"heightmap",label:"Heightmap",type:"heightmap"}],
  outputs: [{id:"heightmap",label:"Textured terrain",type:"heightmap"},{id:"material",label:"Material data",type:"material"}],
  parameters: [
    {id:"name",label:"Material name",type:"text",default:"Sandstone"},
    {id:"color",label:"Base color",type:"color",default:"#b58b62"},
    {id:"roughness",label:"Roughness",type:"number",default:0.85,min:0.04,max:1},
    {id:"metallic",label:"Metallic",type:"number",default:0,min:0,max:1},
    {id:"normalStrength",label:"Normal strength",type:"number",default:1,min:0,max:2}
  ]
};
