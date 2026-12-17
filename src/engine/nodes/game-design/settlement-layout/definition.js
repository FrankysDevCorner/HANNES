import {number,terrainInput} from "../placement.js";

export const definition = {
  type: "settlement-layout", label: "Settlement Layout", category: "Game Design",
  native: {category:"A", implemented:true, generator:false},
  description: "Generate a seeded settlement plan with streets, a central plaza and building footprints. Optional area and exclusion masks control placement. Does not change terrain elevations.",
  inputs: [
    {...terrainInput,label:"Terrain"},
    {id:"area",label:"Area Mask",type:"heightmap",optional:true},
    {id:"exclusion",label:"Exclusion Mask",type:"heightmap",optional:true},
  ],
  outputs: [
    {id:"buildings",label:"Building Mask",type:"heightmap"},
    {id:"roads",label:"Road Mask",type:"heightmap"},
    {id:"plaza",label:"Plaza Mask",type:"heightmap"},
    {id:"settlement",label:"Settlement Mask",type:"heightmap"},
  ],
  parameters: [
    {id:"seed",label:"Seed",type:"integer",min:0,max:2147483647,default:42},
    {id:"style",label:"Layout",type:"enum",options:["Organic","Regular"],default:"Organic"},
    number("size","Settlement size (%)",78,10,100,1),
    number("density","Building density (%)",85,0,100,1),
    number("buildingSize","Building size (%)",5.5,2.5,12,.1),
    number("roadWidth","Road width (%)",1.7,.5,5,.1),
  ],
};
