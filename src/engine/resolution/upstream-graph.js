// @ts-check
/** Index once, then inspect only the dependencies of the requested target. */
export function indexUpstreamGraph(graph) {
  const nodes = new Map();
  const incoming = new Map();
  for (const node of graph?.nodes ?? []) {
    if (nodes.has(node.id)) throw new Error('Native Resample: duplicate node id');
    nodes.set(node.id, node);
    incoming.set(node.id, []);
  }
  for (const edge of graph?.connections ?? []) incoming.get(edge.to.node)?.push(edge);
  return {nodes, incoming};
}

/** Dependency-first order; shared ancestors appear once. No execution policy. */
export function analyzeUpstreamGraph(index, targetId) {
  const {nodes, incoming} = index;
  const order = [], edges = [], visiting = new Set(), visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error(`Cycle in upstream graph: ${id}`);
    if (visited.has(id)) return;
    if (!nodes.has(id)) throw new Error(`Missing upstream node: ${id}`);
    visiting.add(id);
    const ports = new Set();
    for (const edge of incoming.get(id)) {
      if (ports.has(edge.to.input)) throw new Error(`Multiple connections to input: ${id}.${edge.to.input}`);
      ports.add(edge.to.input);
      visit(edge.from.node);
      edges.push(edge);
    }
    visiting.delete(id);
    visited.add(id);
    order.push(nodes.get(id));
  }
  visit(targetId);
  return {order, edges};
}
