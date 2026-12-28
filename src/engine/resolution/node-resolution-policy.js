/** Shared node resolution contract. Ports describe roles, not just storage types:
 * a mask and a terrain can both be heightmap ports yet use different grids.
 * Only temporary consumer inputs are aligned; siblings and generators stay intact.
 */
import { resampleScalarRaster } from './raster-resample.js';
import { resampleVectorRaster } from './vector-raster-resample.js';

export const hybridGenerators = new Set([
  'math-expression', 'field-painter', 'spline', 'image-guided-terrain',
  'ridged-mountains', 'fault-lines',
]);
const maskGenerators = new Set(['building-pad', 'road-path', 'river-path', 'exclusion-zone', 'bridge-anchors', 'settlement', 'settlement-layout', 'water-body']);
const terrainOutputs = new Set(['output', 'terrain-output-simple', 'terrain-output-material']);
const sizes = ['Input', '128', '256', '512', '1024', '2048', '4096'];
const sizeParameter = (id, label) => ({id, label, type:'enum', default:'Input', options:[...sizes]});

const equalInputs = {
  combine: ['a','b'], 'masked-blend': ['a','b'], 'combine-masks': ['a','b'],
  'field-interference': ['a','b'], 'height-select': ['a','b'], 'slope-blend': ['a','b'],
  'material-merge': ['a','b'], 'material-blend': ['a','b'],
};
const primaryInputs = {
  'settlement-layout': 'heightmap', 'vegetation': 'heightmap', 'inverse-erosion': 'heightmap', 'vector-warp': 'heightmap',
  'procedural-material-distribution': 'heightmap', 'material-apply': 'heightmap',
  'biome-material-blend': 'base', 'material-mask': 'material',
  'biome-designer': 'heightmap', 'domain-warp': 'a', 'advanced-biome-designer': 'heightmap',
};
// Explicitly independent channels or structural grids; not pointwise arithmetic.
export const independentInputs = new Set([
  'pbr-material', 'multi-channel-output', 'output', 'terrain-output-material',
  'terrain-composer', 'script-heightmap', 'world',
]);
export function hasResolutionPolicy(type) {
  return Object.hasOwn(equalInputs,type) || Object.hasOwn(primaryInputs,type)
    || independentInputs.has(type);
}
export function resolutionParameters(def) {
  if (hybridGenerators.has(def.type)) {
    const params = def.parameters.map(p => p.id === 'resolution' ? {...p,label:'Resolution'} : p);
    const i = params.findIndex(p => p.id === 'resolution');
    params.splice(i,0,{id:'resolutionMode',label:'Resolution source',type:'enum',default:'Input',options:['Input','Custom']});
    return params;
  }
  if (def.type === 'script-heightmap') return [...def.parameters,{id:'resolutionMode',label:'Resolution source',type:'enum',default:'Input',options:['Input','Custom']}];
  if (maskGenerators.has(def.type) || def.type === 'mask-painter') return [...def.parameters,sizeParameter('maskResolution','Mask resolution')];
  if (terrainOutputs.has(def.type)) return [...def.parameters,sizeParameter('outputResolution','Terrain resolution')];
  return def.parameters;
}
function raster(value) {
  return value && value.kind !== 'pbr-material' && Number.isInteger(value.width) && Number.isInteger(value.height)
    && (value.data || value.kind === 'material' || value.x && value.y);
}
/** Largest sample count wins; ties retain the first primary port's aspect. */
export function largestRaster(values) {
  return values.filter(raster).reduce((a,b) => !a || b.width*b.height > a.width*a.height ? b : a, null);
}
function size(value, max=4096, min=2) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new RangeError('Invalid target resolution');
  return n;
}
/** Resample terrain/distribution fields, never independently sized image maps.
 * Derived layout metadata is intentionally removed once its original grid no
 * longer exists. Preserve byte versus float material weight storage.
 */
export function resizeRaster(source, width, height, options={}) {
  options = {grid:'vertices',...options};
  if (!raster(source) || source.width === width && source.height === height) return source;
  if (source.x && source.y && !source.data) return resampleVectorRaster(source,width,height,options);
  const metadata = source.metadata ? {...source.metadata} : undefined;
  if (metadata) {
    if (metadata.materialWeightMaps) {
      metadata.materialWeightMaps = metadata.materialWeightMaps.map(data => {
        const resized = resampleScalarRaster({width:source.width,height:source.height,data},width,height,options).data;
        return data instanceof Uint8Array || data instanceof Uint8ClampedArray
          ? data.constructor.from(resized,Math.round) : resized;
      });
    }
    for (const key of ['seamlessTerrain','gridSize','tileResolution','tileCache','paintedTiles','voxelBlockSize']) delete metadata[key];
  }
  const value = source.data ? resampleScalarRaster(source,width,height,options) : {...source,width,height};
  return metadata ? {...value,metadata} : value;
}
function resizeWidth(source,target) {
  if (!raster(source)) return source;
  const width = size(target);
  const height = Math.max(2,Math.round(source.height * width / source.width));
  if (height > 4096) throw new RangeError('Target height exceeds 4096');
  return resizeRaster(source,width,height);
}
export function alignNodeInputs(type, inputs, parameters={}) {
  const aligned = {...inputs};
  if(type==="vegetation")return aligned;
  if (hybridGenerators.has(type) && parameters.resolutionMode === 'Custom' && raster(inputs.heightmap)) {
    const n = size(parameters.resolution ?? 256);
    aligned.heightmap = resizeRaster(inputs.heightmap,n,n);
    return aligned;
  }
  if (type === 'mask-painter' && parameters.maskResolution != null && parameters.maskResolution !== 'Input') {
    aligned.heightmap = resizeWidth(inputs.heightmap,parameters.maskResolution);
    return aligned;
  }
  if (terrainOutputs.has(type)) {
    if (parameters.outputResolution != null && parameters.outputResolution !== 'Input')
      aligned.heightmap = resizeWidth(inputs.heightmap,parameters.outputResolution);
    return aligned;
  }
  // The layout generates only masks; author them directly on the selected
  // grid rather than interpolating already rasterized building footprints.
  if (type === 'settlement-layout' && parameters.maskResolution != null && parameters.maskResolution !== 'Input') {
    const target = resizeWidth(inputs.heightmap,parameters.maskResolution);
    if (raster(target)) for (const [port,value] of Object.entries(inputs))
      if (raster(value)) aligned[port] = port === 'heightmap' ? target : resizeRaster(value,target.width,target.height);
    return aligned;
  }
  const equal = equalInputs[type], primary = primaryInputs[type];
  // PBR Merge uses its own independent texture sampling and bake resolution.
  if (type === 'material-merge' && [inputs.a,inputs.b].some(value => value?.kind === 'pbr-material')) return aligned;
  if (equal || primary) {
    const target = equal ? largestRaster(equal.map(port => inputs[port])) : inputs[primary];
    if (raster(target)) for (const [port,value] of Object.entries(inputs))
      if (raster(value)) aligned[port] = resizeRaster(value,target.width,target.height);
  }
  return aligned;
}
export function resolveGeneratedOutputs(type, result, parameters={}) {
  if (maskGenerators.has(type) && result?.mask && parameters.maskResolution != null && parameters.maskResolution !== 'Input')
    return {...result,mask:resizeWidth(result.mask,parameters.maskResolution),
      ...(type==='exclusion-zone' && result.allowed ? {allowed:resizeWidth(result.allowed,parameters.maskResolution)} : {})};
  return result;
}
