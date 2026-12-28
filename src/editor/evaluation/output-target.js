import { isPreviewTarget } from '../../engine/core/graph.js';

// Describe root outputs once for the 3D selector and Play World. A connection
// to Albedo alone cannot supply geometry. Group output ports may have any name.
export function outputTargets(graph) {
  const sources = new Set(graph.nodes.map(n => n.id));
  const wired = new Set(graph.connections.filter(edge =>
    edge.to.input === 'heightmap' && sources.has(edge.from.node)).map(edge => edge.to.node));
  const names = new Map();
  const records = graph.nodes.filter(isPreviewTarget).map((node,index) => {
    const type = node.type === 'seamless-terrain-output' ? 'Seamless Terrain' :
      node.type === 'terrain-output-simple' ? 'Terrain Output (Simple)' :
      node.type === 'terrain-output-material' ? 'Terrain Output (Material)' : 'Terrain Output (Terrain)';
    const label = node.title?.trim() || (type + ' ' + (index+1));
    names.set(label,(names.get(label) ?? 0)+1);
    return {node,id:node.id,label,connected:wired.has(node.id),planar:node.type!=='seamless-terrain-output'};
  });
  const seen = new Map();
  for(const record of records) {
    const label = record.label;
    if(names.get(label)>1) {
      seen.set(label,(seen.get(label) ?? 0)+1);
      record.label = label + ' (' + seen.get(label) + ')';
    }
  }
  return records;
}

const candidate = target => target.planar && target.connected;

export function preferredOutput(targets,selectedId,automatic,gameVisible) {
  const active = targets.find(t => t.id===selectedId);
  if(active && (active.node!==automatic || !gameVisible || candidate(active)))return active;
  const connected = gameVisible && targets.find(candidate);
  return connected || active || targets[0] || null;
}

// Suggestions never launch a different world. Only a deliberate change in
// the existing output selector changes the user's current preview.
export function playTarget(targets,selectedId,preview,inGroup=false) {
  const active = targets.find(t=>t.id===selectedId);
  const others = targets.filter(t=>candidate(t) && t!==active);
  const add = inGroup ? {action:'root',label:'Back to graph'} : {action:'add',label:'Add Terrain Output'};
  const choose = {action:'choose',label:'Choose output'};
  const alternative = others.length===1 ?
    {action:'switch',label:'Use '+others[0].label,id:others[0].id} : others.length ? choose : null;
  if(!active) {
    if(targets.length)return {message:'Select a 3D output to play.',...choose};
    return {message:inGroup?'Add an output in the main graph.':'Play World needs a Terrain Output.',...add};
  }
  if(!active.planar) {
    const empty = targets.find(t=>t.planar);
    const fallback = empty ? {action:'switch',id:empty.id,label:'Use '+empty.label} : add;
    return {message:'Seamless Terrain is for export. Play World needs a regular Terrain Output.',...alternative ?? fallback};
  }
  const show = inGroup ? {action:'root',label:'Back to graph'} :
    {action:'show',id:active.id,label:'Show node'};
  if(!active.connected)return {message:'Connect a heightmap to '+active.label+'.',...alternative ?? show};
  if(preview?.id!==active.id)return {message:'Preparing terrain…',action:'wait'};
  if(preview.script)return {message:'Bake the Script Node to a heightmap before playing.',...alternative ?? show};
  if(preview.failed)return {message:'Check the terrain input for '+active.label+'.',...alternative ?? show};
  if(preview.nonPlanar)return {message:'Choose one terrain without spherical projection or a tile mosaic.',...alternative ?? show};
  return {action:'play',id:active.id,label:active.label,message:'Play World · '+active.label};
}
