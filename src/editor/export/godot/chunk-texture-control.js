import { editorState } from '../../app/state.js';
import { inspectChunkTextures } from './chunk-textures.js';
import { AUTO_TEXTURE, CHUNK_TEXTURE_RESOLUTIONS, fitsChunkTextures, recommendedResolution } from './chunk-texture-options.js';

// Settings follow the active output. Node exports may target a different
// output or a group, so never borrow the main preview for those.
function previewFor(nodeId) {
  if(nodeId!==undefined && (editorState.activeGroupId || nodeId!==editorState.selectedMainOutputId))return null;
  return editorState.snapshotPreview;
}

export function chunkTextureControl(layout,nodeId) {
  const select=document.createElement('select');
  const hint=document.createElement('p');
  hint.className='hannes-export-hint';
  hint.setAttribute?.('role','status');
  const options=new Map();
  for(const size of [0,AUTO_TEXTURE,...CHUNK_TEXTURE_RESOLUTIONS.filter(n=>n>0)]) {
    const option=document.createElement('option');
    option.value=String(size);
    options.set(size,option);
    select.append(option);
  }
  const read=()=>select.value===AUTO_TEXTURE ? AUTO_TEXTURE : Number(select.value);
  function refresh() {
    const choice=read(), grid=Number(layout.value);
    const terrain=previewFor(nodeId);
    let profile=null;
    // A missing or malformed preview must never prevent opening Settings.
    if(terrain) {
      try { profile=inspectChunkTextures(terrain,grid); }
      catch { /* Full validation reports errors on export. */ }
    }
    const {columns,rows}=profile?.layout ?? {columns:grid,rows:grid};
    const channels=profile?.channels ?? 3;
    const best=recommendedResolution(columns,rows,channels);
    const label=columns===1 && rows===1 ? 'Single mesh' : `${columns} × ${rows} chunks`;
    const scope=profile ? label : `${label} (estimate)`;
    options.get(0).textContent='Shared texture';
    options.get(AUTO_TEXTURE).textContent=best ? `Auto · ${best} px per chunk` : 'Auto';
    for(const size of CHUNK_TEXTURE_RESOLUTIONS) {
      if(!size)continue;
      const option=options.get(size);
      const exceeds=channels>0 && !fitsChunkTextures(columns,rows,size,channels);
      // A stored manual setting always stays visible. Never rewrite a project
      // or disable a potentially valid low-poly choice on a provisional grid.
      option.disabled=!!profile && exceeds && choice!==size;
      option.textContent=`${size} × ${size}`+(exceeds ? (profile?' · too large':' · check layout') : ' per chunk');
    }
    hint.className='hannes-export-hint';
    if(!channels) {
      hint.textContent='No surface maps on this output. Texture resolution has no effect.';
    } else if(!choice) {
      hint.textContent='One texture set for the whole terrain. Choose Auto for more detail per chunk.';
    } else if(choice===AUTO_TEXTURE) {
      hint.textContent=`${scope} · ${best} × ${best} px each. Auto adapts to the final mesh and material.`;
    } else if(!fitsChunkTextures(columns,rows,choice,channels)) {
      hint.className+=' hannes-texture-warning';
      hint.textContent=profile
        ? `${choice} px is too large for ${label}. Choose Auto (${best} px) or Shared texture.`
        : `${choice} px may exceed the budget for ${label}. Try Auto (${best} px). The final mesh is checked on export.`;
    } else {
      hint.textContent=`${scope} · Fixed at ${choice} px per chunk. Auto would use ${best} px.`;
    }
    return !(profile && channels && choice && choice!==AUTO_TEXTURE && !fitsChunkTextures(columns,rows,choice,channels));
  }
  select.addEventListener('change',refresh);
  select.addEventListener('focus',refresh);
  layout.addEventListener('change',refresh);
  return {select,hint,refresh,read};
}
