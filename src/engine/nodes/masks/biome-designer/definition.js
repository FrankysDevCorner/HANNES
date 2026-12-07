export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
 type: "biome-designer", label: "Biome Designer", category: "Masks",
 description: "Paint each biome with its own mask; set its surface in Biome Studio. Double-click to edit.",
 inputs: [{id:"heightmap",label:"Height",type:"heightmap"},...Array.from({length:8},(_,i)=>({id:`mask${i+1}`,label:`Biome ${i+1} mask`,type:"heightmap",optional:true}))],
 outputs: [{id:"terrain",label:"Colored terrain",type:"heightmap"},...Array.from({length:8},(_,i)=>({id:`biome${i+1}`,label:`Biome ${i+1} mask`,type:"heightmap"}))],
 parameters: [
 {id:"biomes",label:"Biome definitions",type:"text",default:""},
 {id:"biome1Name",label:"Biome 1 name",type:"text",default:"Lowlands"},
 {id:"biome1Height",label:"Biome 1 height",type:"number",default:0.15,min:0,max:1},
 {id:"biome1Temp",label:"Biome 1 temperature",type:"number",default:0.75,min:0,max:1},
 {id:"biome1Moist",label:"Biome 1 moisture",type:"number",default:0.7,min:0,max:1},
 {id:"biome2Name",label:"Biome 2 name",type:"text",default:"Highlands"},
 {id:"biome2Height",label:"Biome 2 height",type:"number",default:0.5,min:0,max:1},
 {id:"biome2Temp",label:"Biome 2 temperature",type:"number",default:0.5,min:0,max:1},
 {id:"biome2Moist",label:"Biome 2 moisture",type:"number",default:0.5,min:0,max:1},
 {id:"biome3Name",label:"Biome 3 name",type:"text",default:"Alpine"},
 {id:"biome3Height",label:"Biome 3 height",type:"number",default:0.85,min:0,max:1},
 {id:"biome3Temp",label:"Biome 3 temperature",type:"number",default:0.2,min:0,max:1},
 {id:"biome3Moist",label:"Biome 3 moisture",type:"number",default:0.3,min:0,max:1},
 {id:"softness",label:"Transition softness",type:"number",default:0.12,min:0.01,max:1}
 ]
};
