export const MAX_COMPOSER_RESOLUTION = 4096;
export const tileSizes = Array.from({length:128}, (_,i) => String((i+1)*32));
export const editableGrids = current => String(current) === '8' ? ['2','4','8'] : ['2','4'];
// Retain legacy 8×8 for project loading and evaluation.
export const grids = ['2','4','8'];
export const availableGrids = size => tileSizes.includes(String(size)) ? grids.filter(n => Number(n)*Number(size) <= MAX_COMPOSER_RESOLUTION) : [];
export const tilePort = (row,col) => `r${row+1}c${col+1}`;
export function composerPorts(grid) {
  const n = Number(grid);
  if (!grids.includes(String(grid))) throw new RangeError('Invalid Terrain Composer grid');
  return Array.from({length:n*n}, (_,i) => ({id:tilePort(Math.floor(i/n),i%n),label:`R${Math.floor(i/n)+1} C${i%n+1}`,type:'heightmap'}));
}
export const definition = {
  native: { category: "B", implemented: false, status: "special", generator: false },
  type:'terrain-composer', label:'Terrain Composer', category:'Compositing',
  description:'Merge independent square heightmaps into a larger square terrain with smooth seam transitions. All tiles must match Tile Resolution.',
  inputs:composerPorts('2'), outputs:[{id:'heightmap',label:'Heightmap',type:'heightmap'}],
  parameters:[
    {id:'tileResolution',label:'Tile Resolution',type:'integer',default:256,min:32,max:4096,step:32},
    {id:'gridSize',label:'Grid Size',type:'enum',default:'2',options:grids},
    {id:'blendWidth',label:'Blend Width (%)',type:'number',default:20,min:1,max:50},
    {id:'blendMode',label:'Blend Mode',type:'enum',default:'Smooth',options:['Smooth','Linear']}
  ]
};
export function composerDefinition(node,base) {
  return node?.type === definition.type ? {...base,inputs:composerPorts(node.parameters?.gridSize ?? '2')} : base;
}
