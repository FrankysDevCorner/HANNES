import { blendedRoughness, blendedTangentNormal, materialWeights } from '../nodes/shared/algorithms/materials/material-layers.js';
export function blendedMetallic(stops, weights) {
  let sum=0,value=0;
  for(let k=0;k<stops.length;k++){const w=Math.max(0,weights[k]||0);sum+=w;value+=w*Math.max(0,Math.min(1,Number(stops[k].metallic)||0));}
  return sum?value/sum:0;
}
// Top-down RGBA raster. Splat preview shows the first four weights (fourth in white).
export function materialChannelRgba(terrain, channel, width=terrain.width, height=terrain.height, sampleNormal=()=>null) {
  const stops=terrain.metadata?.materialLayers;
  if(!stops?.length)return null;
  const maps=terrain.metadata.materialWeightMaps, out=new Uint8Array(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const u=(x+.5)/width,v=(y+.5)/height,i=Math.floor(v*terrain.height)*terrain.width+Math.floor(u*terrain.width);
    const raw=maps?stops.map((_,k)=>maps[k][i]/255):materialWeights(terrain.data[i],stops);
    const sum=raw.reduce((a,b)=>a+b,0),w=raw.map((a,k)=>sum?a/sum:k===0?1:0);
    let rgb;
    if(channel==='normal')rgb=blendedTangentNormal(stops,w,s=>sampleNormal(s,u,v)).map(n=>n*.5+.5);
    else if(channel==='splat')rgb=[0,1,2].map(k=>Math.min(1,(w[k]||0)+(w[3]||0)));
    else if(channel==='roughness'||channel==='metallic')rgb=Array(3).fill(channel==='roughness'?blendedRoughness(stops,w):blendedMetallic(stops,w));
    else throw new Error('Unknown material channel');
    out.set([...rgb.map(n=>Math.round(n*255)),255],(y*width+x)*4);
  }
  return out;
}
