import {terrainInput,terrainOutput,maskOutput,number} from "../placement.js";
export const definition={
  type:"vegetation",label:"Vegetation",category:"Game Design",gameOnly:true,
  native:{category:"A",implemented:true,generator:false},
  description:"Paint where vegetation can grow, or connect a mask (white = plants, black = none). The terrain is unchanged. Export a HANNES Game World ZIP to generate trees.",
  inputs:[terrainInput,{id:"mask",label:"Mask (optional)",type:"heightmap",optional:true}],
  outputs:[terrainOutput,maskOutput("Vegetation mask")],
  parameters:[
    {id:"startArea",label:"Starting area",type:"enum",options:["Empty","Entire terrain"],default:"Empty"},
    number("density","Density (%)",50,0,100,1),
    {id:"seed",label:"Seed",type:"integer",default:2026,min:0,max:2147483647}
  ]
};
