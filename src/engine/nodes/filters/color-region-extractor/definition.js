import { extractColorRegion } from "./implementation.js";
export const definition = {
  native: { category: "special", implemented: true, generator: true },
  type: "color-region-extractor", label: "Color Region Extractor", category: "Filters",
  description: "Extract a soft grayscale mask from an imported image by matching a selected RGB color. Click the image preview to pick a color.",
  inputs: [], outputs: [{id:"heightmap",label:"Color mask",type:"heightmap"}],
  parameters: [
    {id:"image",label:"Source image",type:"image",default:""},
    {id:"resolution",label:"Resolution",type:"integer",default:256,min:2,max:4096},
    {id:"targetColor",label:"Target color",type:"color",default:"#32a852"},
    {id:"tolerance",label:"Color tolerance",type:"number",default:0.12,min:0,max:1},
    {id:"softness",label:"Soft edge",type:"number",default:0.1,min:0,max:1},
    {id:"invert",label:"Invert",type:"boolean",default:false}
  ]
};
export const execute = (_inputs, parameters) => extractColorRegion(parameters);
