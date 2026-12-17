import {pointsParameter,terrainInput,maskOutput} from "../placement.js";
export const definition = {
  type:"exclusion-zone",label:"Exclusion Zone",category:"Game Design",
  native:{category:"A",implemented:true,generator:false},
  description:"Mark an editable closed region in 3D View. The exclusion mask is white inside; the allowed area is its inverse. Terrain is not modified.",
  inputs:[terrainInput],
  outputs:[maskOutput("Exclusion mask"),{id:"allowed",label:"Allowed area mask",type:"heightmap"}],
  parameters:[pointsParameter],
};
