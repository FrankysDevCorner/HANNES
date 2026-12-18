import {getOperation} from '../../engine/nodes/registry.js';
import {readWorldLayout} from '../../engine/nodes/compositing/world/layout.js';
export function remapTemplateWorld(node, ids) {
  if(node.type !== 'world') return node;
  return {...node,parameters:{...node.parameters,worldLayout:JSON.stringify(Object.fromEntries(Object.entries(readWorldLayout(node.parameters.worldLayout)).map(([k,v])=>[k,{...v,node:ids.get(v.node)??v.node}])) )}};
}
export function templateTerminal(entry, root, id, source) {
  const spec=entry.templateTerminal;
  if(!spec) return null;
  if(!['output','terrain-output-simple','terrain-output-material','seamless-terrain-output'].includes(spec.type)) throw Error('Invalid template terminal');
  const def=getOperation(spec.type);
  const connections=Object.entries(spec.inputs).map(([input,port])=>{
    const binding=root.outputs.find(p=>p.id===port);
    if(!binding||!def.inputs.some(p=>p.id===input)) throw Error('Invalid template terminal binding');
    return {from:source(binding),to:{node:id,input}};
  });
  const stages=[];
  if(spec.seamlessModifier){
    const stageId=`${id}-seamless`;
    const stage={id:stageId,type:"seamless-terrain",parameters:{...Object.fromEntries(getOperation("seamless-terrain").parameters.map(p=>[p.id,p.default])),...spec.seamlessModifier}};
    const height=connections.find(c=>c.to.input==="heightmap");
    if(!height) throw Error("Missing seamless source");
    connections.push({from:height.from,to:{node:stageId,input:"heightmap"}});
    height.from={node:stageId,output:"heightmap"}; stages.push(stage);
  }
  if(spec.heightRemap){
    const stageId=`${id}-relief`;
    const stage={id:stageId,type:"remap",title:"Template Height",parameters:{...Object.fromEntries(getOperation("remap").parameters.map(p=>[p.id,p.default])),...spec.heightRemap}};
    const height=connections.find(c=>c.to.input==="heightmap");
    if(!height) throw Error("Missing template relief source");
    connections.push({from:height.from,to:{node:stageId,input:"heightmap"}});
    height.from={node:stageId,output:"heightmap"}; stages.push(stage);
  }
  return {stages,node:{id,type:spec.type,parameters:{...Object.fromEntries(def.parameters.map(p=>[p.id,p.default])),...spec.parameters}},connections};
}
