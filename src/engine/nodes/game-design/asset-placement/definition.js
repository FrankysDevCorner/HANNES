import {terrainInput,terrainOutput,pointsParameter} from "../placement.js";
export const definition = {
  type:"asset-placement",label:"Asset Anchors",category:"Game Design",gameOnly:true,
  native:{category:"A",implemented:true,generator:false},
  description:"Place neutral anchors in 3D View. Game determines the asset for each anchor. Set position, rotation and scale without changing the terrain.",
  inputs:[terrainInput],outputs:[terrainOutput],
  parameters:[{...pointsParameter,label:"Asset anchors"}]
};
