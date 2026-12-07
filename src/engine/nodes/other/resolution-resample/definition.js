/** Resample editor node. Native evaluation remains limited to supported graph paths. */
export const definition = {
  native: { category: "special", implemented: false, status: "boundary", generator: false },
  type: 'resolution-resample',
  label: 'Resample',
  category: 'Other',
  description: 'Resamples heightmaps using raster interpolation or supported native evaluation paths.',
  inputs: [{id:'heightmap',label:'Heightmap',type:'heightmap'}],
  outputs: [{id:'heightmap',label:'Heightmap',type:'heightmap'}],
  parameters: [
    {id:'resolution',label:'Target resolution',type:'integer',default:512,min:2,max:4096},
    {id:'mode',label:'Evaluation',type:'enum',default:'existing',options:['existing','native']},
    {id:'method',label:'Interpolation',type:'enum',default:'bilinear',options:['bilinear','nearest']},
  ],
};
