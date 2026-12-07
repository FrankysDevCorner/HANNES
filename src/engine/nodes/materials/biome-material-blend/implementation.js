import { materialWeights } from '../../shared/algorithms/materials/material-layers.js';

const clamp = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
function weightsFor(terrain) {
  const layers = terrain.metadata?.materialLayers;
  if (!Array.isArray(layers) || !layers.length) throw new TypeError('Material terrain needs material layers');
  const maps = terrain.metadata?.materialWeightMaps;
  const size = terrain.width * terrain.height;
  if (maps !== undefined) {
    if (!Array.isArray(maps) || maps.length !== layers.length || maps.some(m => m?.length !== size))
      throw new RangeError('Material weight maps must match layers and resolution');
    return maps.map(map => Float32Array.from(map, value => clamp(Number(value) / 255)));
  }
  // Height Material Layers uses implicit elevation weights; calculate them here.
  const result = layers.map(() => new Float32Array(size));
  for (let i=0;i<size;i++) {
    const weights=materialWeights(terrain.data[i],layers);
    for(let k=0;k<layers.length;k++) result[k][i]=weights[k];
  }
  return result;
}
export function blendBiomeMaterials(base, materials, mask) {
  if (!base?.data || !materials?.data || !mask?.data) throw new TypeError('Biome Material Blend requires three heightmap inputs');
  const size=base.width*base.height;
  if ([base,materials,mask].some(m=>m.width!==base.width||m.height!==base.height||m.data.length!==size))
    throw new RangeError('Biome Material Blend inputs must have identical resolution');
  const newLayers=materials.metadata?.materialLayers;
  const newMaps=weightsFor(materials);
  const oldLayers=base.metadata?.materialLayers ?? [];
  const oldMaps=oldLayers.length ? weightsFor(base) : [];
  const layers=[...structuredClone(oldLayers),...structuredClone(newLayers)];
  const maps=layers.map(()=>new Float32Array(size));
  for(let i=0;i<size;i++) {
    const t=clamp(Number(mask.data[i]));
    let k=0;
    for(const old of oldMaps) maps[k++][i]=clamp(Number(old[i]))*(1-t);
    for(const next of newMaps) maps[k++][i]=clamp(Number(next[i]))*t;
    // Renderer and export consume materialWeightMaps as byte-scale (0..255).
    // Preserve the mask contribution, including where no base material exists.
    for (let j=0;j<maps.length;j++) maps[j][i]*=255;
  }
  return {...base,metadata:{...base.metadata,materialLayers:layers,materialWeightMaps:maps,operation:'biome-material-blend'}};
}
export const execute=(inputs)=>blendBiomeMaterials(inputs.base,inputs.materials,inputs.mask);
