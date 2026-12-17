import {pointsParameter,terrainInput,terrainOutput,maskOutput,number} from "../placement.js";
export const definition={
  type:"bridge-anchors",label:"Bridge Anchors",category:"Game Design",
  native:{category:"A",implemented:true,generator:false},
  description:"Place two aligned bridge landing pads in 3D View. Only the ends are levelled; no bridge geometry is created.",
  inputs:[terrainInput],outputs:[terrainOutput,maskOutput("Anchor mask")],
  parameters:[
    number("width","Width (%)",8,.1,100),
    number("length","Length (%)",5,.1,100),
    number("transition","Transition (%)",2,0,50),
    {id:"target",label:"Anchor elevation",type:"enum",options:["Same height","Follow terrain"],default:"Same height"},
    pointsParameter,
  ],
};
