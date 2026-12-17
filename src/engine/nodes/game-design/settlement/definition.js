import {pointsParameter,terrainInput,terrainOutput,maskOutput,number} from "../placement.js";
export const definition={
  type:"settlement",label:"Settlement",category:"Game Design",
  native:{category:"A",implemented:true,generator:false},
  description:"Outline a region in 3D View and distribute level building sites on suitable terrain. Seed controls the deterministic placement.",
  inputs:[terrainInput],outputs:[terrainOutput,maskOutput("Building mask")],
  parameters:[
    {id:"count",label:"Building count",type:"integer",min:1,max:32,default:8},
    {id:"seed",label:"Seed",type:"integer",min:0,max:2147483647,default:42},
    number("width","Site width (%)",8,2,50),
    number("length","Site length (%)",6,2,50),
    number("spacing","Spacing (%)",3,0,30),
    number("transition","Transition (%)",1,0,10),
    number("maxSlope","Max slope (°)",30,0,90),
    number("heightSpan","Height / terrain span (%)",40,0,1000,1),
    pointsParameter,
  ],
};
