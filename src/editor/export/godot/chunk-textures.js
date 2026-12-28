import { terrainMeshLayout, terrainChunkRegions } from './glb.js';
import { CHUNK_TEXTURE_GUTTER as G, chunkTextureSide, checkChunkTextureBudget,
  validateTextureChoice, AUTO_TEXTURE, recommendedResolution, MAX_TERRAIN_GLB_BYTES } from './chunk-texture-options.js';
import { materialExportData } from '../materials/material-export.js';
import { sampleExportTexture } from '../materials/material-texture-sampling.js';
import { pbrExportImage } from '../materials/pbr-export-maps.js';
import { rgbaPngBytes, decodeMaterialTexture } from '../materials/texture-encoding.js';

// Core edge texel centres coincide with the actual mesh edges, including
// uneven grids. A gutter contains real samples on both sides of each edge.
// UVs in the GLB map the mesh to these core texel centres.
export function chunkSampleAxes(region,resolution) {
  const side=chunkTextureSide(resolution), span=resolution-1;
  const axis=(a,b)=>Float64Array.from({length:side},(_,i)=>
    i===G?a:i===G+span?b:Math.max(0,Math.min(1,a+(b-a)*(i-G)/span)));
  return {sampleU:axis(region.u0,region.u1),sampleV:axis(region.v0,region.v1)};
}

export function sampleRasterRegion(image, side, axes) {
  if(!image)return null;
  const {width:w,height:h,rgba}=image;
  const result=new Uint8Array(side*side*4);
  for(let y=0;y<side;y++) {
    const v=axes.sampleV[y];
    const sy=Math.max(0,Math.min(h-1,v*h-.5)), y0=Math.floor(sy),y1=Math.min(h-1,y0+1),fy=sy-y0;
    for(let x=0;x<side;x++) {
      const u=axes.sampleU[x];
      const sx=Math.max(0,Math.min(w-1,u*w-.5)), x0=Math.floor(sx),x1=Math.min(w-1,x0+1),fx=sx-x0;
      const a=(y0*w+x0)*4,b=(y0*w+x1)*4,c=(y1*w+x0)*4,d=(y1*w+x1)*4,i=(y*side+x)*4;
      for(let k=0;k<4;k++)result[i+k]=Math.round((rgba[a+k]*(1-fx)+rgba[b+k]*fx)*(1-fy)+(rgba[c+k]*(1-fx)+rgba[d+k]*fx)*fy);
    }
  }
  return result;
}

// Read metadata only. The settings hint and the baker share the exact same
// mesh partition and count metallic + roughness as one packed image.
export function inspectChunkTextures(terrain,chunkGrid) {
  const stops=terrain.metadata?.materialLayers??[];
  const explicit=Object.fromEntries(['albedo','normal','roughness','metallic'].map(key=>[key,pbrExportImage(terrain,key)]));
  const hasLayers=stops.length>0;
  const channels=Number(!!explicit.albedo||hasLayers)+Number(!!explicit.normal||stops.some(stop=>!!stop.normalMap))+Number(!!explicit.roughness||!!explicit.metallic||hasLayers);
  const layout=terrainMeshLayout(terrain,chunkGrid);
  return {layout,channels,stops,explicit,hasLayers};
}

export async function godotChunkTextures(terrain, {chunkGrid=8,textureResolution=0}={},
  {encode=rgbaPngBytes,decode=decodeMaterialTexture,onProgress=()=>{},yieldTile=()=>new Promise(resolve=>setTimeout(resolve,0))}={}) {
  validateTextureChoice(textureResolution);
  if(!textureResolution)return null;
  const {layout,channels,stops,explicit,hasLayers}=inspectChunkTextures(terrain,chunkGrid);
  if(!channels)return null;
  if(textureResolution===AUTO_TEXTURE) {
    textureResolution=recommendedResolution(layout.columns,layout.rows,channels);
    if(!textureResolution)throw Error('No chunk texture size fits. Choose Shared texture.');
  }
  checkChunkTextureBudget(layout.columns,layout.rows,textureResolution,channels);
  const regions=terrainChunkRegions(layout);
  const side=chunkTextureSide(textureResolution);
  const keys=['texture','roughnessMap','metallicMap','normalMap','aoMap'];
  // Decode original layer assets once, not once per chunk.
  const decoded=await Promise.all(stops.map(async stop=>Object.fromEntries(await Promise.all(keys.map(async key=>[key,await decode(stop,key)])))));
  const indices=new Map(stops.map((stop,i)=>[stop,i]));
  const sample=(stop,u,v,key)=>{
    const image=decoded[indices.get(stop)]?.[key];
    return image?sampleExportTexture(image,stop,u,v):null;
  };
  const tiles=[];
  let bytes=0;
  for(let i=0;i<regions.length;i++) {
    onProgress(`Baking ${textureResolution} px chunk textures ${i+1}/${regions.length}`);
    await yieldTile();
    const axes=chunkSampleAxes(regions[i],textureResolution);
    // Material blend and tiled source imagery are evaluated at new sample
    // positions. Explicit imported/baked rasters remain authoritative.
    const bundle=hasLayers?materialExportData(terrain,(s,u,v)=>sample(s,u,v,'texture'),
      {width:side,height:side,...axes,mapsOnly:true,sampleChannel:sample}):null;
    const images={};
    const save=async(key,rgba)=>{
      if(!rgba)return;
      const image=await encode(side,side,rgba);
      bytes+=image.byteLength;
      if(bytes>MAX_TERRAIN_GLB_BYTES)throw Error('Chunk texture PNGs exceed the 128 MiB GLB budget. Reduce texture resolution.');
      images[key]=image;
    };
    await save('albedo',sampleRasterRegion(explicit.albedo,side,axes)??bundle?.colors);
    await save('normal',sampleRasterRegion(explicit.normal,side,axes)??bundle?.normal);
    const rough=sampleRasterRegion(explicit.roughness,side,axes)??bundle?.roughness;
    const metal=sampleRasterRegion(explicit.metallic,side,axes)??bundle?.metallic;
    if(rough||metal) {
      const packed=new Uint8Array(side*side*4);
      for(let p=0;p<packed.length;p+=4) {
        packed[p]=255;packed[p+1]=rough?.[p]??255;packed[p+2]=metal?.[p]??0;packed[p+3]=255;
      }
      await save('metallicRoughness',packed);
    }
    tiles.push(images);
  }
  return {resolution:textureResolution,tiles};
}
