// Public node declaration. Keep type and ports stable for saved projects.
export const definition = {
  native: { category: "A", implemented: true, generator: false },
  "type": "slope-mask",
  "label": "Slope Mask",
  "category": "Masks",
  "description": "Select a slope interval with soft edges; reverse start and end to select its complement.",
  "inputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
    }
  ],
  "outputs": [
    {
      "id": "heightmap",
      "label": "Heightmap",
      "type": "heightmap"
    }
  ],
  "parameters": [
    {id:"units", label:"Measure", type:"enum", options:["Relative","Degrees"], default:"Relative"},
    {id:"minAngle", label:"Start (°)", type:"number", min:0,max:90,step:0.1,default:0},
    {id:"maxAngle", label:"End (°)", type:"number", min:0,max:90,step:0.1,default:15},
    {id:"softnessDeg", label:"Soft edge (°)", type:"number", min:0,max:90,step:0.1,default:0},
    {id:"sizeX", label:"Terrain width (m)", type:"number", min:0.01,max:1000000,step:0.01,default:100},
    {id:"sizeY", label:"Terrain length (m)", type:"number", min:0.01,max:1000000,step:0.01,default:100},
    {id:"heightSpan", label:"Height span (m)", type:"number", min:0,max:1000000,step:0.01,default:40},
    {
      "id": "strength",
      "label": "Slope sensitivity",
      "type": "number",
      "default": 4,
      "min": 0,
      "max": 100
    },
    {
      "id": "low",
      "label": "Slope start",
      "type": "number",
      "default": 0.25,
      "min": 0,
      "max": 1
    },
    {
      "id": "high",
      "label": "Slope end",
      "type": "number",
      "default": 0.75,
      "min": 0,
      "max": 1
    },
    {
      "id": "feather",
      "label": "Soft edge",
      "type": "number",
      "default": 0.05,
      "min": 0,
      "max": 1
    }
  ]
};
