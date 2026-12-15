export const definition = {
  type:"river-path", label:"River Path", category:"Game Design",
  native:{category:"A",implemented:true,generator:false},
  description:"Carve a channel from source to mouth. Choose Edit river in 3D View and place points downstream. River mask includes the banks.",
  inputs:[{id:"heightmap",label:"Heightmap",type:"heightmap"}],
  outputs:[{id:"heightmap",label:"Terrain",type:"heightmap"},{id:"mask",label:"River mask",type:"heightmap"}],
  parameters:[
    {id:"shape",label:"Path shape",type:"enum",options:["Straight","Smooth"],default:"Smooth"},
    {id:"width",label:"Bed width (%)",type:"number",min:0.1,max:100,step:0.1,default:3},
    {id:"shoulder",label:"Bank width (%)",type:"number",min:0,max:50,step:0.1,default:4},
    {id:"depth",label:"Bed depth",type:"number",min:0,max:1,step:0.001,default:0.03},
    {id:"fall",label:"Total drop",type:"number",min:0,max:1,step:0.001,default:0.1},
    {id:"points",label:"Points",type:"points",default:[]},
  ],
};
