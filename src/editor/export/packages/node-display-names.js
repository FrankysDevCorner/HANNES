import { getOperation } from '../../../engine/nodes/registry.js';

// Match the expanded graph's IDs without exposing those technical IDs in UI
// diagnostics. Group instances use the visible title or the library group name.
export function nodeDisplayNames(graph, groups = []) {
  const names = new Map(), templates = new Map(groups.map(g => [g.id,g]));
  function visit(source, prefix = '', parents = [], ancestors = new Set()) {
    for (const node of source.nodes) {
      const id = prefix + node.id;
      if (node.type === 'group') {
        const group = templates.get(node.groupId);
        const label = node.title?.trim() || group?.name?.trim() || 'Group';
        const path = [...parents,label];
        names.set(id,path.join(' / '));
        if (group && !ancestors.has(group.id)) visit(group,id+'/',path,new Set([...ancestors,group.id]));
      } else {
        const label = node.title?.trim() || getOperation(node.type).label;
        names.set(id,[...parents,label].join(' / '));
      }
    }
  }
  visit(graph);
  return names;
}
export function nodeDisplayName(node,names) {
  return names?.get(node.id) || node.title?.trim() || getOperation(node.type).label;
}
