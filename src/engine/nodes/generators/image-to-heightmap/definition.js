import { generateImageHeightmap, decodeImage } from "./implementation.js";
export const definition = {
  native: { category: "special", implemented: true, generator: true },
  type: "image-to-heightmap", label: "Image to Heightmap", category: "Generators",
  description: "Convert a locally imported color image to terrain heights. Image pixels are embedded in the saved project.",
  inputs: [], outputs: [{id:"heightmap",label:"Heightmap",type:"heightmap"},{id:"texturedTerrain",label:"Textured Terrain",type:"heightmap"}],
  parameters: [
    {id:"image",label:"Source image",type:"image",default:""},
    {id:"resolution",label:"Resolution",type:"integer",default:256,min:2,max:4096},
    {id:"mode",label:"Conversion",type:"enum",default:"luminance",options:["luminance","average","red","green","blue","color-map"]},
    {id:"invert",label:"Invert",type:"boolean",default:false},
    {id:"contrast",label:"Contrast",type:"number",default:1,min:0,max:5},
    {id:"heightMin",label:"Height minimum",type:"number",default:0,min:0,max:1},
    {id:"heightMax",label:"Height maximum",type:"number",default:1,min:0,max:1},
    {id:"colorBlue",label:"Blue height",type:"number",default:0,min:0,max:1},
    {id:"colorGreen",label:"Green height",type:"number",default:0.25,min:0,max:1},
    {id:"colorYellow",label:"Yellow height",type:"number",default:0.5,min:0,max:1},
    {id:"colorBrown",label:"Brown height",type:"number",default:0.75,min:0,max:1},
    {id:"colorWhite",label:"White height",type:"number",default:1,min:0,max:1}
  ]
};
export const execute = (_inputs, parameters) => {
  const heightmap = generateImageHeightmap(parameters);
  const image = decodeImage(parameters.image ?? "");
  const texturedTerrain = image ? {
    ...heightmap,
    metadata: {
      materialLayers: [{height: 0, color: "#ffffff", name: "Imported image", textureScale: 1}],
      sourceColorImage: {width: image.width, height: image.height, data: image.data},
    },
  } : heightmap;
  return {heightmap, texturedTerrain};
};
