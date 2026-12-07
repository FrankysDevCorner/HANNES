/** Deterministic layered layout. Supports selected subsets and real node sizes. */
export function arrangeGraph(graph, positions, sizes, selected = null) {
  const nodes = graph.nodes.filter((n) => positions.has(n.id));
  const ids = new Set(nodes.map((n) => n.id));
  const chosen = selected ? new Set([...selected].filter((id) => ids.has(id))) : ids;
  if (!chosen.size) return new Map();
  const connections = graph.connections.filter((c) => ids.has(c.from.node) && ids.has(c.to.node));
  const predecessors = new Map(nodes.map((n) => [n.id, []]));
  const successors = new Map(nodes.map((n) => [n.id, []]));
  for (const c of connections) {
    predecessors.get(c.to.node).push(c.from.node);
    successors.get(c.from.node).push(c.to.node);
  }
  // Relax each edge at most N times; cyclic graphs remain bounded.
  const depth = new Map(nodes.map((n) => [n.id, 0]));
  for (let i = 0; i < nodes.length - 1; i++) {
    let changed = false;
    for (const c of connections) {
      const next = Math.min(nodes.length - 1, depth.get(c.from.node) + 1);
      if (next > depth.get(c.to.node)) {
        depth.set(c.to.node, next);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const groups = new Map();
  for (const n of nodes) {
    if (!chosen.has(n.id)) continue;
    const d = depth.get(n.id);
    if (!groups.has(d)) groups.set(d, []);
    groups.get(d).push(n.id);
  }
  const layers = [...groups.keys()].sort((a, b) => a - b);
  const minX = Math.min(...[...chosen].map((id) => positions.get(id).x));
  const minY = Math.min(...[...chosen].map((id) => positions.get(id).y));
  const result = new Map();
  let x = minX;
  for (const layer of layers) {
    const members = groups.get(layer);
    // Favor adjacency to predecessors, otherwise preserve original vertical order.
    members.sort((a, b) => {
      const rank = (id) => {
        const preds = predecessors.get(id).filter((p) => result.has(p));
        return preds.length
          ? preds.reduce((sum, p) => sum + result.get(p).y, 0) / preds.length
          : positions.get(id).y;
      };
      return rank(a) - rank(b) || a.localeCompare(b);
    });
    let y = minY,
      maxWidth = 0;
    for (const id of members) {
      const size = sizes.get(id) ?? { width: 235, height: 90 };
      result.set(id, { x, y });
      y += Math.max(60, size.height) + 45;
      maxWidth = Math.max(maxWidth, size.width);
    }
    x += maxWidth + 100;
  }
  return result;
}
