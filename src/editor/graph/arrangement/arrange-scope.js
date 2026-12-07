/** Resolve the arrange target strictly within the graph currently being edited.
 * Zero or one selected visible node (or stale selection) means all visible nodes.
 */
export function arrangeScope(graph, selection) {
  const visibleIds = new Set(graph.nodes.map((node) => node.id));
  const selectedVisible = new Set([...selection].filter((id) => visibleIds.has(id)));
  return selectedVisible.size >= 2 ? selectedVisible : visibleIds;
}
