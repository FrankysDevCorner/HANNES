// Controls are scoped to a single branch. Shared ancestors occur just once.
export const toolKinds = new Map([
  ["road-path","route"], ["river-path","route"], ["building-pad","pad"], ["spline","route"],
  ["crater-stamp","crater"], ["field-painter","brush"],
  ["mask-painter","brush"], ["sculpt-layer","brush"],
]);

export function hasTerrainInput(graph, node) {
  return graph.connections.some(c => c.to.node === node.id && c.to.input === "heightmap");
}

export function terrainTools(graph, focus, output) {
  const nodes = new Map(graph.nodes.map(n => [n.id,n]));
  if (!nodes.has(output)) return [];
  const inputs = new Map();
  for (const {from,to} of graph.connections) {
    if (!inputs.has(to.node)) inputs.set(to.node,[]);
    inputs.get(to.node).push({port:to.input,id:from.node});
  }
  // Breadth first, with stable input port ordering even if wires are recreated.
  for (const list of inputs.values()) list.sort((a,b)=>a.port.localeCompare(b.port,"en"));
  function upstream(ids) {
    const seen = new Set(ids);
    for (const current of seen)
      for (const edge of inputs.get(current) ?? []) seen.add(edge.id);
    return seen;
  }
  const connected = upstream([output]);
  const starts = (Array.isArray(focus) ? focus : [focus]).filter(id=>connected.has(id));
  const tools = [];
  for (const id of upstream(starts)) {
    const node = nodes.get(id);
    if (node && !node.bypassed && toolKinds.has(node.type)) tools.push(node);
  }
  return tools;
}
