import { roadSpans } from '../../../engine/nodes/game-design/road-path/implementation.js';

export const MAX_VEGETATION_ROADS=32;
export const MAX_VEGETATION_ROAD_POINTS=8192;

// Keep the exact flattened segments used by the road operation, including
// bends and shoulders. The Game decides where trees fit on the final terrain.
export function roadClearance(field,p,size) {
  if(p.points.length<2)return null;
  if(field.width!==field.height)throw Error('Road clearance export requires a square terrain raster.');
  const w=field.width-1,lines=roadSpans(p.points,p.shape,w,w);
  const points=[...lines[0],...lines.slice(1).flatMap(line=>line.slice(1))].map(({x,y})=>[x/w,y/w]);
  return {points,width:p.width*size/100,shoulder:p.shoulder*size/100};
}

export const MAX_VEGETATION_ZONES=64;
export const MAX_VEGETATION_CELLS=1048576;

export function vegetationZone(mask,seed) {
  if(!mask?.data||mask.width<2||mask.height<2||mask.width>256||mask.height>256||
    mask.width*mask.height!==mask.data.length)throw Error("Invalid Vegetation mask.");
  const weights=Uint8Array.from(mask.data,v=>Math.round(Math.max(0,Math.min(1,v))*255));
  let binary="";
  for(let i=0;i<weights.length;i+=8192)binary+=String.fromCharCode(...weights.subarray(i,i+8192));
  return {bounds:[0,0,1,1],width:mask.width,height:mask.height,weights:btoa(binary),seed};
}

export function vegetationSeed(zones) {
  if(zones.length===1)return zones[0].seed;
  let seed=2026;
  for(const z of zones)seed=Math.imul(seed^z.seed,16777619)&0x7fffffff;
  return seed;
}

// Source groups and painted World tiles can contain the node even if it is
// not a root node. This only enables collection, not placement on unrelated paths.
export function containsVegetation(graph,groups=[],seen=new Set()) {
  if(!graph||seen.has(graph))return false;
  seen.add(graph);
  return graph.nodes?.some(n=>!n.bypassed&&(n.type==="vegetation"||
    n.worldContext&&containsVegetation(n.worldContext.graph,n.worldContext.groups,seen)))||
    groups?.some(g=>containsVegetation(g,[],seen));
}
