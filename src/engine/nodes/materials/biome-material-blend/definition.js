export const definition = {
  native: { category: "C", implemented: true, status: "native", generator: false },
  type: 'biome-material-blend', label: 'Biome Material Blend', category: 'Advanced Materials',
  description: 'Apply Height Material Layers only within a selected biome mask. Chain for additional biomes.',
  inputs: [
    {id:'base',label:'Base terrain',type:'heightmap'},
    {id:'materials',label:'Material terrain',type:'heightmap'},
    {id:'mask',label:'Biome mask',type:'heightmap'}
  ],
  outputs:[{id:'heightmap',label:'Textured terrain',type:'heightmap'}],
  parameters: []
};
