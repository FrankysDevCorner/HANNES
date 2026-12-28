// @ts-check
import {readWorldLayout} from "../nodes/compositing/world/layout.js";
// Stable, append-only slot IDs. A disconnected slot is retained so existing
// project references and undo snapshots never acquire a different meaning.
export function dynamicInputPorts(ids, {prefix='source-',type='heightmap',label='Terrain source'}={}) {
  if (!Array.isArray(ids) || new Set(ids).size!==ids.length || ids.some(id=>typeof id!=='string'||!id.startsWith(prefix)||id===`${prefix}new`)) throw new Error('Invalid dynamic input IDs');
  return [...ids.map((id,i)=>({id,type,label:`${label} ${i+1}`,optional:true})),{id:`${prefix}new`,type,label:`+ ${label}`,optional:true,dynamicPlaceholder:true}];
}
export function appendDynamicInput(ids,prefix='source-') {
  dynamicInputPorts(ids,{prefix});
  let n=1;while(ids.includes(`${prefix}${n}`))n++;
  const id=`${prefix}${n}`;return {id,ids:[...ids,id]};
}
export function worldInputDefinition(node,base) {
  return node?.type==='world' && Array.isArray(node.parameters?.worldInputs) ? {...base,inputs:dynamicInputPorts(node.parameters.worldInputs)} : base;
}
export function worldSourceConnected(graph,worldId,source) {
  return graph.connections.some(e=>e.to.node===worldId && e.to.input.startsWith('source-') && e.from.node===source.node && e.from.output===source.output);
}

// Migration is explicit and atomic: no changes if any painted source is invalid.
export function planWorldInputMigration(world, sources, eligible) {
  const ids=[], connections=[], seen=new Set();
  for(const source of sources) {
    const key=JSON.stringify([source.node,source.output]);
    if(seen.has(key))continue;
    if(!eligible.some(e=>e.from.node===source.node&&e.from.output===source.output))throw new Error('Missing or incompatible painted source: '+source.node+'.'+source.output);
    seen.add(key);
    const next=appendDynamicInput(ids);ids.push(next.id);
    connections.push({from:{node:source.node,output:source.output},to:{node:world.id,input:next.id}});
  }
  return {ids,connections};
}

// Keep occupied or explicitly reserved slots; never renumber surviving IDs.
/** @param {string[]} ids @param {Iterable<string>} occupied @param {Iterable<string>} [reserved] */
export function pruneDynamicInputs(ids, occupied, reserved = []) {
  const keep = new Set([...occupied, ...reserved]);
  return ids.filter(id => keep.has(id));
}
export function disconnectedWorldTiles(graph, world, layout = readWorldLayout(world.parameters.worldLayout)) {
  if (!Array.isArray(world.parameters.worldInputs)) return [];
  return Object.keys(layout).filter(key => !worldSourceConnected(graph, world.id, layout[key]));
}
export function reconcileWorldInputs(graph, previous = graph) {
  for (const world of graph.nodes) {
    const ids = world.parameters?.worldInputs;
    if (world.type !== 'world' || !Array.isArray(ids)) continue;
    const occupied = graph.connections.filter(e => e.to.node === world.id).map(e => e.to.input);
    const layout = readWorldLayout(world.parameters.worldLayout);
    const missing = disconnectedWorldTiles(graph, world, layout);
    // Only remove sources actually disconnected by this edit; do not silently
    // discard pre-existing orphan tiles from imported or older projects.
    const removed = missing.filter(key => worldSourceConnected(previous, world.id, layout[key]));
    for (const key of removed) delete layout[key];
    if (removed.length) world.parameters.worldLayout = JSON.stringify(layout);
    const reserved = new Set((graph.inputs ?? []).filter(port => port.to.node === world.id).map(port => port.to.input));
    const next = pruneDynamicInputs(ids, occupied, reserved);
    if (next.length !== ids.length) world.parameters.worldInputs = next;
  }
}
