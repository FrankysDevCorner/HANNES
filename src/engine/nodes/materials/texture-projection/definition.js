export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  type: "texture-projection", label: "Source Image Projection", category: "Advanced Materials",
  description: "Move, rotate and scale the source image color from Image to Heightmap. Does not affect layer textures or PBR Sets.",
  inputs: [{id:"heightmap",label:"Textured terrain",type:"heightmap"}],
  outputs: [{id:"heightmap",label:"Projected terrain",type:"heightmap"}],
  parameters: [
    {id:"offsetX",label:"Offset X",type:"number",default:0,min:-2,max:2},
    {id:"offsetY",label:"Offset Y",type:"number",default:0,min:-2,max:2},
    {id:"scale",label:"Texture scale",type:"number",default:1,min:0.05,max:16},
    {id:"rotation",label:"Rotation (degrees)",type:"number",default:0,min:-180,max:180},
    {id:"wrap",label:"Outside image",type:"enum",default:"repeat",options:["repeat","clamp"]},
  ],
};
