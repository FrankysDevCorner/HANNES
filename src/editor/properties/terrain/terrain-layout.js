/** A layout permutation maps destination positions to original input IDs. */
export function remapTileTargets(graph, nodeId, ports, order) {
  if (ports.length !== order.length || new Set(ports).size !== ports.length || new Set(order).size !== ports.length || order.some(id => !ports.includes(id))) throw new Error('Invalid tile layout');
  const destinations = new Map(order.map((id,i) => [id,ports[i]]));
  for (const edge of [...graph.connections, ...(graph.inputs ?? [])]) {
    if (edge.to?.node === nodeId && destinations.has(edge.to.input)) edge.to.input = destinations.get(edge.to.input);
  }
}

/** Resize a draft permutation without discarding occupied destinations. */
export function resizeTileLayout(ports, order, nextPorts, occupied) {
  const mapping = new Map(ports.map((p,i)=>[p,order[i]]));
  if (ports.some(p=>!nextPorts.includes(p)&&occupied(mapping.get(p)))) throw new Error('Disconnect or move affected tiles before shrinking the grid.');
  // Empty slots need no persistent source identity. Keep occupied sources only.
  const used = new Set();
  const next = nextPorts.map(p=>{const source=mapping.get(p);if(source && occupied(source)){used.add(source);return source;}return null;});
  const free = [...new Set([...nextPorts,...ports,...order])].filter(p=>!used.has(p)&&!occupied(p));
  return next.map(p=>p??free.shift());
}

export function applyTileDraft(graph,nodeId,ports,order,parameters, assignments = new Map()) {
  const destinations=new Map(order.map((source,i)=>[source,ports[i]]));
  for(const edge of [...graph.connections,...(graph.inputs??[])]) {
    if(edge.to.node!==nodeId)continue;
    if(!destinations.has(edge.to.input) && !(assignments.has(edge.to.input) && assignments.get(edge.to.input)===null && graph.connections.includes(edge)))throw new Error('Occupied tile would be removed.');
  }
  graph.connections=graph.connections.filter(e=>e.to.node!==nodeId||destinations.has(e.to.input));
  for(const edge of [...graph.connections,...(graph.inputs??[])])if(edge.to.node===nodeId)edge.to.input=destinations.get(edge.to.input);
  for (const [source, from] of assignments) {
    const input = destinations.get(source);
    if (!input) continue;
    graph.connections = graph.connections.filter(e => !(e.to.node === nodeId && e.to.input === input));
    if (from) graph.connections.push({from:{...from},to:{node:nodeId,input}});
  }
  Object.assign(graph.nodes.find(n=>n.id===nodeId).parameters,parameters);
}

/** Exclude the composer and all downstream nodes to prevent feedback loops. */
export function eligibleTileOutputs(graph, nodeId, getDefinition) {
  const blocked = new Set([nodeId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const e of graph.connections) if (blocked.has(e.from.node) && !blocked.has(e.to.node)) {blocked.add(e.to.node);changed=true;}
  }
  return graph.nodes.flatMap(node => {
    if (blocked.has(node.id)) return [];
    try {return getDefinition(node).outputs.filter(p=>p.type==='heightmap').map(p=>({from:{node:node.id,output:p.id},label:`${node.title || node.type} (${node.id}) · ${p.label || p.id}`}));}
    catch {return [];}
  });
}

/** Clone one instance and its incoming data edges, sharing upstream sources. */
export function draftTileInstance(graph, from, id) {
  const source=graph.nodes.find(n=>n.id===from.node);
  if(!source || graph.nodes.some(n=>n.id===id)) throw new Error('Invalid instance source or ID');
  if(graph.inputs?.some(e=>e.to.node===source.id)) throw new Error('Source has exposed group inputs; duplicate it in the graph instead.');
  return {node:{...structuredClone(source),id},connections:graph.connections.filter(e=>e.to.node===source.id).map(e=>({...structuredClone(e),to:{...e.to,node:id}})),from:{node:id,output:from.output}};
}
