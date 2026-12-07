import {worldSourceConnected} from "../../../engine/core/dynamic-inputs.js";
import {eligibleTileOutputs} from '../terrain/terrain-layout.js';
// Any typed heightmap output is eligible, regardless of operation category.
// The current tile evaluator cannot evaluate a World inside another World.
export function eligibleWorldSources(graph,worldId,groups,definition){
  function dependsOnWorld(g,id,seen=new Set()){
    const n=g.nodes.find(n=>n.id===id);if(!n||seen.has(n))return false;
    const path=new Set(seen).add(n);
    if(n.type==='world')return true;
    if(n.type==='group'){
      const t=groups.find(t=>t.id===n.groupId);
      if(t?.nodes.some(child=>dependsOnWorld(t,child.id,path)))return true;
    }
    return g.connections.some(e=>e.to.node===id&&dependsOnWorld(g,e.from.node,path));
  }
  return eligibleTileOutputs(graph,worldId,definition).filter(c=>!dependsOnWorld(graph,c.from.node));
}
export function worldBrushes(graph,worldId,groups,definition){
  const wired=Array.isArray(graph.nodes.find(n=>n.id===worldId)?.parameters?.worldInputs);
  return eligibleWorldSources(graph,worldId,groups,definition).filter(c=>!wired || worldSourceConnected(graph,worldId,c.from));
}
export function brushColor(source){let h=0;for(const c of JSON.stringify({node:source.node,output:source.output}))h=(Math.imul(h,31)+c.charCodeAt(0))|0;return `hsl(${(h>>>0)%360} 35% 48%)`;}
