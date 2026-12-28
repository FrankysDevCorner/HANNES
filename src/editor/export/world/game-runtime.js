import {CHUNK_TEXTURE_FEATURE} from '../godot/chunk-texture-options.js';
import {WEB_PLAY_PROTOCOL} from './web-play.js';

// Studio never ships a Game binary. Check the external same-origin mount
// before evaluating terrain or sending any world data.
export async function checkGameRuntime({
  baseURL=document.baseURI, fetchImpl=fetch
}={}) {
  let manifest;
  try {
    const response=await fetchImpl(new URL('game/runtime.json',baseURL),{
      cache:'no-store', credentials:'same-origin', signal:AbortSignal.timeout(5000)
    });
    if(!response.ok)throw Error('Runtime unavailable');
    manifest=await response.json();
  } catch {
    throw Error('HANNES Game is not installed. Extract the Game Developer package into the Studio folder (game/) and use the local Studio launcher.');
  }
  if(manifest?.id!=='hannes-game'||manifest.protocol!==WEB_PLAY_PROTOCOL||
      manifest.worldFormat!==2||manifest.entry!=='index.html'||
      typeof manifest.version!=='string'||!/^\d+\.\d+\.\d+$/.test(manifest.version)||
      !Array.isArray(manifest.features)||!manifest.features.includes("asset-anchors-v1")){
    throw Error('Incompatible HANNES Game runtime. Install a compatible Game Developer version.');
  }
  return manifest;
}

export function requireChunkTextureFeature(runtime) {
  if(!runtime.features.includes(CHUNK_TEXTURE_FEATURE))
    throw Error('Per-chunk textures require HANNES Game R52 (0.51.0) or newer. Install it or select Shared texture in World Settings.');
}
export function requireWorldFeatures(runtime,manifest) {
  if(manifest.chunk_textures)requireChunkTextureFeature(runtime);
  if(manifest.assets?.length && !(Array.isArray(runtime.features)&&runtime.features.includes("asset-anchors-v1")))
    throw Error("This world uses Asset Anchors. Install HANNES Game R16 (0.15.0) or newer.");
}
