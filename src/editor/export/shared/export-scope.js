/** Follow only incoming graph edges; disconnected branches cannot enter a project export. */
export function upstreamNodeIds(graph, outputId) {
  const known = new Set((graph.nodes ?? []).map(node => node.id));
  if (!known.has(outputId)) return new Set();
  const visited = new Set([outputId]);
  const queue = [outputId];
  while (queue.length) {
    const current = queue.pop();
    for (const edge of graph.connections ?? []) {
      if (edge.to?.node !== current || !known.has(edge.from?.node) || visited.has(edge.from.node)) continue;
      visited.add(edge.from.node);
      queue.push(edge.from.node);
    }
  }
  return visited;
}

