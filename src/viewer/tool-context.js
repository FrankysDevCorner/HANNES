import { terrainPlacementTypes } from "../engine/nodes/game-design/placement.js";
// Controls are scoped to a single branch. Shared ancestors occur just once.
export const toolKinds = new Map([
  ...terrainPlacementTypes.map(type=>[type,type==="building-pad"?"pad":type==="player-spawn"?"spawn":type==="asset-placement"?"asset":"route"]), ["spline","route"],
  ["crater-stamp","crater"], ["field-painter","brush"],
  ["mask-painter","brush"], ["vegetation","brush"], ["sculpt-layer","brush"],
]);

export function hasTerrainInput(graph, node) {
  return graph.connections.some(c => c.to.node === node.id && c.to.input === "heightmap");
}

// Mask tools can work against their own surface, independently of the project output.
export function canEditWithoutOutput(graph, node) {
  return ["spline","field-painter"].includes(node.type) ||
    ([...terrainPlacementTypes,"mask-painter","vegetation"].includes(node.type) && hasTerrainInput(graph,node));
}

export function terrainTools(graph, focus, output) {
  const nodes = new Map(graph.nodes.map(n => [n.id,n]));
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
  const connected = upstream(nodes.has(output) ? [output] : []);
  const starts = (Array.isArray(focus) ? focus : [focus]).filter(id=>nodes.has(id));
  const mainBranch = upstream(starts.filter(id=>connected.has(id)));
  const tools = [];
  for (const id of upstream(starts)) {
    const node = nodes.get(id);
    if (node && !node.bypassed && toolKinds.has(node.type) &&
      (mainBranch.has(id) || canEditWithoutOutput(graph,node))) tools.push(node);
  }
  return tools;
}
