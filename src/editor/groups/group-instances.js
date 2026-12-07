/** Add another reference to an existing group definition (not a cloned template). */
export function addSharedGroupInstance(graph, groups, groupId, id) {
  if (!groups.some((group) => group.id === groupId)) throw new Error(`Unknown group ${groupId}`);
  if (graph.nodes.some((node) => node.id === id)) throw new Error(`Duplicate node id ${id}`);
  const node = { id, type: "group", groupId, parameters: {} };
  return { graph: { ...graph, nodes: [...graph.nodes, node] }, node };
}

/** Clone every group occurrence independently, including nested definitions. */
export function duplicateIndependentNodes(nodes, groups, allocateNodeId) {
  const reserved = new Set(groups.map(g => g.id));
  const definitions = [], mappings = [];
  function copyGroup(id, ancestors = new Set()) {
    if (ancestors.has(id)) throw new Error(`Recursive group ${id}`);
    const source = groups.find(g => g.id === id);
    if (!source) throw new Error(`Unknown group ${id}`);
    let n = 2, next = `${id}-copy-${n}`;
    while (reserved.has(next)) next = `${id}-copy-${++n}`;
    reserved.add(next);
    const copy = structuredClone(source);
    copy.id = next;
    mappings.push([id, next]);
    for (const node of copy.nodes) if (node.type === 'group')
      node.groupId = copyGroup(node.groupId, new Set([...ancestors, id]));
    definitions.push(copy);
    return next;
  }
  const copies = nodes.map(node => {
    const copy = structuredClone(node);
    copy.id = allocateNodeId();
    if (copy.type === 'group') copy.groupId = copyGroup(copy.groupId);
    return copy;
  });
  return { copies, definitions, mappings };
}
