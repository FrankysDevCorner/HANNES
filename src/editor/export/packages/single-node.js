import { editorState,navigationStack } from '../../app/state.js';
import { setMessage } from '../../graph/model.js';
import { requestScriptExecutionPermission, reachableScripts, scriptProjectSignal } from '../../evaluation/script-execution-permission.js';
import { downloadBytes,downloadBlob } from '../shared/download.js';
import { pbrFileStem } from '../materials/pbr-package.js';
import { planNodeExport,evaluateNodeExport } from './node-export-evaluation.js';
import { buildNodePackage } from './typed-node-package.js';
import { visibleGraph } from '../../groups/group-navigation.js';
import { materialLayerParameters } from '../../../engine/materials/layer-parameters.js';
import { exportMaterialPresetPackage } from '../../assets/material-preset-package.js';
let exporting=false;
async function createPackage(plan, signal){
  if(!plan.usesScript&&typeof Worker==='function'){
    let worker;
    try{worker=new Worker(new URL('./node-export-worker.js',import.meta.url),{type:'module'});}catch{/* Browser without module workers. */}
    if(worker){
      try{return await new Promise((resolve,reject)=>{
        worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
        worker.onerror=e=>reject(Error(e.message||'Export worker could not start.'));
        worker.onmessageerror=()=>reject(Error('Export worker returned invalid data.'));
        worker.postMessage(plan);
      });}finally{worker.terminate();}
    }
  }
  return buildNodePackage({...plan,outputs:await evaluateNodeExport(plan, {signal})});
}
export async function exportSingleNode(nodeId){
  if(exporting)return setMessage('An export is already running.',true);
  exporting=true;
  try{
    const plan=planNodeExport(structuredClone(editorState.graph),structuredClone(editorState.groups),nodeId,navigationStack.map(x=>x.instanceId));
    const signal = plan.usesScript ? scriptProjectSignal() : undefined;
    if (plan.usesScript) {
      const nodes = reachableScripts(plan.graph, plan.refs.map(ref => ref.node));
      if (!await requestScriptExecutionPermission(nodes)) throw Error('Script execution was not approved.');
    }
    setMessage('Preparing node export…');
    await new Promise(resolve=>setTimeout(resolve,30));
    if (signal?.aborted) return;
    const {bytes,manifest}=await createPackage(plan, signal);
    if (signal?.aborted) return;
    downloadBlob(bytes,`${pbrFileStem(plan.node.title||nodeId)}_Outputs.zip`,60000);
    const missing=manifest.ports.filter(p=>p.status==='no-data').length;
    setMessage(`Exported ${manifest.ports.length-missing} output(s)${missing?` · ${missing} without data`:''}${manifest.warnings.length?' · see manifest warnings':''}.`);
  }catch(error){setMessage(`Node export failed: ${error.message}`,true);}finally{exporting=false;}
}
/** Keep the existing reimportable setup export distinct from evaluated weights. */
export async function exportNodeMaterialPreset(nodeId){
  try{
    const node=visibleGraph().nodes.find(n=>n.id===nodeId);if(!node)throw Error('Node not found.');
    const layers=node.type==='pbr-material-layers'?(node.parameters.layers?.length?structuredClone(node.parameters.layers):[{name:'PBR Layer',height:.5,color:'#777d80'}]):materialLayerParameters(node.parameters);
    const name=node.title?.trim()||'Material Setup';
    const bytes=await exportMaterialPresetPackage({name,layers,source:{nodeId,nodeType:node.type}});
    downloadBytes(bytes,`${pbrFileStem(nodeId)}_Material.zip`,'application/zip');setMessage('Exported material preset.');
  }catch(error){setMessage(`Material preset export failed: ${error.message}`,true);}
}
