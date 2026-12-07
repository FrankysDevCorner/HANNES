// Stage 40: a simple, ordered heightmap evolution controller.
const choices = ["None", "Geological Forces", "Hydraulic Erosion", "Thermal Erosion", "Seasonal Erosion"];
export const definition = {
  native: { category: "D", implemented: true, generator: false },
  type: "geological-evolution", label: "Geological Evolution", category: "Modifiers",
  description: "Apply up to three ordered geological processes repeatedly to a heightmap. Uses existing algorithms; no physical time model.",
  inputs: [{id:"heightmap",label:"Heightmap",type:"heightmap"}],
  outputs: [{id:"heightmap",label:"Evolved terrain",type:"heightmap"}],
  parameters: [
    {id:"steps",label:"Evolution steps",type:"integer",default:5,min:1,max:50},
    ...[1,2,3].map((n)=>({id:`process${n}`,label:`Process ${n} (order)`,type:"enum",default:["Geological Forces","Hydraulic Erosion","Thermal Erosion"][n-1],options:choices})),
    {id:"forceMode",label:"Geological force",type:"enum",default:"Uplift",options:["Compression","Extension","Shear","Uplift","Subsidence"]},
    {id:"forceStrength",label:"Geological strength",type:"number",default:0.08,min:0,max:1,step:0.01},
    {id:"erosionIterations",label:"Erosion iterations per step",type:"integer",default:5,min:1,max:50},
    {id:"erosionStrength",label:"Erosion strength",type:"number",default:0.45,min:0,max:1,step:0.01},
    {id:"rainfall",label:"Rainfall",type:"number",default:0.08,min:0,max:1,step:0.01},
    {id:"thermalStrength",label:"Thermal strength",type:"number",default:0.3,min:0,max:1,step:0.01}
  ]
};
