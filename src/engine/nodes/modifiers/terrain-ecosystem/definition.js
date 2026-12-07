export const definition = {
  native: { category: "D", implemented: true, generator: false },
  type: "terrain-ecosystem", label: "Seasonal Erosion", category: "Modifiers",
  description: "Coupled stylized wet/dry seasons: repeated hydraulic erosion, sediment deposition and optional thermal relaxation. Not a physical climate or hydrology solver.",
  inputs: [{id:"heightmap",label:"Base terrain",type:"heightmap"}],
  outputs: [
    {id:"heightmap",label:"Evolved terrain",type:"heightmap"},
    {id:"erosion",label:"Cumulative erosion",type:"heightmap"},
    {id:"deposition",label:"Cumulative deposition",type:"heightmap"},
    {id:"sediment",label:"Final suspended sediment",type:"heightmap"},
    {id:"flow",label:"Cumulative water flow",type:"vector-field"}
  ],
  parameters: [
    {id:"cycles",label:"Climate cycles",type:"integer",default:3,min:1,max:8},
    {id:"iterations",label:"Iterations per cycle",type:"integer",default:12,min:1,max:50},
    {id:"rainfall",label:"Average rainfall",type:"number",default:0.08,min:0,max:1,step:0.01},
    {id:"seasonality",label:"Wet/dry variation",type:"number",default:0.6,min:0,max:1,step:0.01},
    {id:"strength",label:"Erosion strength",type:"number",default:0.6,min:0,max:1,step:0.01},
    {id:"evaporation",label:"Evaporation",type:"number",default:0.2,min:0,max:1,step:0.01},
    {id:"thermal",label:"Thermal relaxation",type:"number",default:0.15,min:0,max:1,step:0.01}
  ]
};
