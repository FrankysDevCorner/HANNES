import { editorState, navigationStack } from '../../app/state.js';
import { setMessage } from '../../graph/model.js';
import { renderWorldFields } from './world-fields.js';
import { getProjectSettings } from '../../project/project-actions.js';
import { godotTextureOptions, textureSummary } from '../godot/export.js';
import { planNodeExport } from '../packages/node-export-evaluation.js';
import { downloadBlob, downloadStem } from '../shared/download.js';
import { evaluateWorld, buildWorldZip } from './world-package.js';

let exporting = false;
async function evaluate(plan, options, onProgress) {
  if (typeof Worker !== 'function') return evaluateWorld(plan, options, { onProgress });
  const worker = new Worker(new URL('./world-worker.js', import.meta.url), { type: 'module' });
  try {
    return await new Promise((resolve, reject) => {
      worker.onmessage = ({ data }) => {
        if (typeof data.progress === 'string') onProgress?.(data.progress);
        else if (data.error) reject(Error(data.error));
        else resolve(data);
      };
      worker.onerror = e => reject(Error(e.message || 'World export worker failed.'));
      worker.onmessageerror = () => reject(Error('Invalid world export worker response.'));
      worker.postMessage({ plan, options });
    });
  } finally { worker.terminate(); }
}

// Give the editor a paint before long synchronous preparation stages, just as
// the texture exporter does. The fallback keeps headless tests deterministic.
const paint = () => typeof requestAnimationFrame === 'function' && !document.hidden
  ? new Promise(resolve => {
    const timeout = setTimeout(resolve,100);
    requestAnimationFrame(() => { clearTimeout(timeout); setTimeout(resolve,0); });
  })
  : Promise.resolve();

export function worldBuildBusy(){return exporting;}
export async function withWorldBuild(task) {
  if(exporting)throw Error('A HANNES Game World export is already in progress.');
  exporting=true;
  try{return await task();}finally{exporting=false;}
}

// Freeze graph and export settings at the explicit user action. The Play
// World receiver gets exactly the same bytes as the downloadable World ZIP.
export function captureWorldRequest(nodeId, options, {root=false}={}) {
  return {
    graph:structuredClone(editorState.graph),groups:structuredClone(editorState.groups),
    instancePath:root?[]:navigationStack.map(x=>x.instanceId),nodeId,options:{...options}
  };
}

export async function prepareWorldArchive({graph,groups,nodeId,instancePath,options},onProgress=()=>{}) {
  await paint();
  const plan=planNodeExport(graph,groups,nodeId,instancePath,{includeDisplayNames:true});
  const result=await evaluate(plan,options,onProgress);
  onProgress('Preparing materials');
  await paint();
  const textureOptions=await godotTextureOptions(result.terrain,options,onProgress);
  result.textureSummary=textureSummary(options,textureOptions.chunkTextures);
  if(textureOptions.chunkTextures)result.manifest.chunk_textures=true;
  onProgress('Building ZIP');
  await paint();
  const blob=buildWorldZip(result,{...options,...textureOptions});
  return {blob,result};
}

export function currentAmplitude(){return getProjectSettings().terrainHeightPercent/100;}

export function renderWorldExport({nodeId,content,submit,close}) {
  const info=document.createElement('p');
  info.textContent=`Game Source includes terrain, water, placements and vegetation. Terrain height follows 3D View (${getProjectSettings().terrainHeightPercent}%). Terrain size scales both width and height.`;
  content.append(info);
  const fields=renderWorldFields(content,getProjectSettings().gameWorld,{nodeId});
  submit.onclick=async()=>{
    const world=fields.read();
    if(!world)return;
    const options={...world,amplitude:currentAmplitude()};
    if(worldBuildBusy()){close();setMessage('Exporting HANNES Game world — already in progress…');return;}
    close();
    setMessage('Preparing HANNES Game export…');
    try{
      await withWorldBuild(async()=>{
        const request=captureWorldRequest(nodeId,options);
        const {blob,result}=await prepareWorldArchive(request,progress=>setMessage(`Exporting HANNES Game world — ${progress}…`));
        const stem=downloadStem(options.name)||'World';
        downloadBlob(blob,`${stem}.world.zip`,60000);
        const message=`World exported: ${result.manifest.buildings.length} buildings, ${result.manifest.bridges.length} bridges, ${result.manifest.rivers.length} rivers, ${result.manifest.water_bodies.length} water bodies.`+(result.manifest.assets?.length?` ${result.manifest.assets.length} assets.`:"")+(result.manifest.vegetation_zones?` ${result.manifest.vegetation_zones.zones.length} vegetation zones.`:result.manifest.vegetation?' Automatic trees enabled.':'');
        setMessage([message,result.textureSummary,...result.warnings].filter(Boolean).join(' '),false,null,result.warnings.length>0);
      });
    }catch(error){setMessage(`World export failed: ${error.message}`,true);}
  };
}
