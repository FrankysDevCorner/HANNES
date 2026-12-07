export const definition = {
  native: { category: "special", implemented: false, status: "special", generator: false },
  type: 'script-heightmap', label: 'Script Node', category: 'Scripting',
  description: 'Trusted JavaScript per pixel. Experimental: supports an optional second heightmap input.',
  inputs: [{id:'heightmap',label:'Heightmap',type:'heightmap'}, {id:'terrainB',label:'Terrain B',type:'heightmap',optional:true}],
  outputs: [{id:'heightmap',label:'Heightmap',type:'heightmap'}],
  parameters: [{id:'source',label:'JavaScript (return a height value)',type:'text',default:'return height;'}]
};
