/** Core PBR maps for the unified terrain export. No browser dependencies. */
import { generateNormalMap } from '../../../engine/nodes/filters/normal-map-generator/implementation.js';

export function pbrFileStem(name) {
  return String(name ?? 'Terrain').trim().replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'Terrain';
}

export function heightNormalRgba(heightmap) {
  if (heightmap.width < 2 || heightmap.height < 2) throw new Error('Normal map needs at least 2x2 height samples');
  return generateNormalMap(heightmap).metadata.normalMap.rgba;
}

/** Roughness = sum of normalized material weights times each layer's scalar roughness. */
export function roughnessRgba(bundle) {
  if(bundle.roughness)return bundle.roughness;
  const { width, height, stops, masks } = bundle;
  if (!stops?.length || masks?.length !== stops.length) throw new TypeError('Material weights required for roughness');
  const pixels = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    let sum = 0, rough = 0;
    for (let k = 0; k < stops.length; k++) {
      const weight = masks[k][i] / 255;
      const value = Number(stops[k].roughness ?? 1);
      sum += weight;
      rough += weight * (Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 1);
    }
    const byte = Math.round(255 * (sum > 0 ? rough / sum : 1));
    pixels.set([byte, byte, byte, 255], i * 4);
  }
  return pixels;
}

export function metallicRgba(bundle) {
  if(bundle.metallic)return bundle.metallic;
  const {width,height,stops,masks}=bundle;
  const out=new Uint8Array(width*height*4);
  for(let i=0;i<width*height;i++){let sum=0,value=0;for(let k=0;k<stops.length;k++){const w=masks[k][i];sum+=w;value+=w*Math.max(0,Math.min(1,Number(stops[k].metallic)||0));}const b=Math.round(sum?255*value/sum:0);out.set([b,b,b,255],i*4);}
  return out;
}
