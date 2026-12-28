import { TERRAIN_CHUNK_GRIDS } from '../../../shared/terrain-chunk-grids.js';

import { AUTO_TEXTURE, CHUNK_TEXTURE_RESOLUTIONS } from '../godot/chunk-texture-options.js';

export const DEFAULT_WORLD_OPTIONS = Object.freeze({name:'World',size:100,chunkGrid:8,textureResolution:0,waterLevel:null,trees:false});

// Terrain height is a project setting shared with 3D View and Godot export.
// Legacy projects without Game World settings receive the former tab defaults.
export function normalizeWorldOptions(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid Game World settings');
  const {name,size,chunkGrid,textureResolution,waterLevel,trees}={...DEFAULT_WORLD_OPTIONS,...value};
  if(typeof name!=='string'||!name.trim()||name.length>80||
    !Number.isFinite(size)||size<2||size>1000||!TERRAIN_CHUNK_GRIDS.includes(chunkGrid)||(textureResolution!==AUTO_TEXTURE&&!CHUNK_TEXTURE_RESOLUTIONS.includes(textureResolution))||
    (waterLevel!==null&&(!Number.isFinite(waterLevel)||waterLevel<0||waterLevel>1))||typeof trees!=='boolean')
    throw Error('Invalid Game World settings');
  return {name:name.trim(),size,chunkGrid,textureResolution,waterLevel,trees};
}
