import { isPreviewTarget } from '../../engine/core/graph.js';
import { expandGroups } from '../../engine/groups/groups.js';

import { readWorldLayout } from '../../engine/nodes/compositing/world/layout.js';

const implicit = new Set(['terrain-composer', 'script-heightmap']);
// Root-only isolated edits: ordinary groups are transparent after expansion.
// Keep the conservative fallback for implicit references and invalid templates.
export function canReuseMain(graph, ids, groups = [], activeGroupId = null) {
  if (activeGroupId || !ids.length) return false;
  const changed = new Set(ids);
  if (graph.nodes.some(n => implicit.has(n.type))) return false;
  // World tiles reference root sources without graph wires. Include even off-grid
  // references conservatively; a missing source may become available on creation.
  for (const node of graph.nodes.filter(n => n.type === 'world')) {
    if (changed.has(node.id) || Object.values(readWorldLayout(node.parameters?.worldLayout)).some(source => changed.has(source.node))) return false;
  }
  if (graph.nodes.some(n => changed.has(n.id) && (isPreviewTarget(n) || n.type === 'group'))) return false;
  if (graph.connections.some(c => changed.has(c.from.node) || changed.has(c.to.node))) return false;
  if (groups.length || graph.nodes.some(n => n.type === 'group')) {
    try {
      const expanded = expandGroups(graph, groups);
      if (expanded.nodes.some(n => implicit.has(n.type) || (n.type === 'world' && !graph.nodes.some(root => root.id === n.id && root.type === 'world')))) return false;
      // Reject ambiguous expanded identifiers rather than retaining stale data.
      if (new Set(expanded.nodes.map(n => n.id)).size !== expanded.nodes.length) return false;
      if (expanded.connections.some(c => changed.has(c.from.node) || changed.has(c.to.node))) return false;
    } catch { return false; }
  }
  return true;
}
