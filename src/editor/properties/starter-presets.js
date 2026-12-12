export const examples = {
  noise: [
    {name:"Rolling hills", values:{scale:3, octaves:3, roughness:0.35}},
    {name:"Rocky slopes", values:{scale:8, octaves:6, roughness:0.7}},
  ],
  "ridged-mountains": [
    {name:"Long ridges", values:{scale:3, sharpness:1.5, warp:0.1}},
    {name:"Broken peaks", values:{scale:6, sharpness:3, warp:0.6}},
  ],
  dunes: [
    {name:"Wind lines", values:{frequency:18, direction:25, irregularity:0.1}},
    {name:"Drifting sand", values:{frequency:6, direction:70, irregularity:0.85}},
  ],
  "island-archipelago": [
    {name:"Scattered islets", values:{count:12, coverage:0.3, coastRoughness:0.7}},
    {name:"Twin islands", values:{count:2, coverage:0.6, coastRoughness:0.25}},
  ],
  mesa: [
    {name:"Table mountain", values:{count:1, radius:0.38, plateau:0.75}},
    {name:"Desert towers", values:{count:9, radius:0.12, plateau:0.3}},
  ],
  fjord: [
    {name:"Narrow inlet", values:{branches:1, width:0.025, meander:0.25}},
    {name:"Branching coast", values:{branches:6, width:0.075, meander:0.6}},
  ],
  "crater-field": [
    {name:"Impact basins", values:{count:6, radius:0.14, rim:0.45}},
    {name:"Pitted plain", values:{count:85, radius:0.035, rim:0.2}},
  ],
  "river-delta": [
    {name:"Broad estuary", values:{branches:3, spread:0.45, width:0.055}},
    {name:"Tidal fan", values:{branches:12, spread:0.95, width:0.012}},
  ],
  terrace: [
    {name:"Rice terraces", values:{steps:10, strength:1, softness:0.08}},
    {name:"Weathered shelves", values:{steps:5, strength:0.7, softness:0.55}},
  ],
  "voxel-terrain": [
    {name:"Chunky blocks", values:{blockSize:12, levels:8}},
    {name:"Fine steps", values:{blockSize:3, levels:32}},
  ],
};
