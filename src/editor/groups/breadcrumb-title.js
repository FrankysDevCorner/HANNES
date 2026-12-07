/** Resolve the visible title of the exact group instance entered from its parent. */
export function breadcrumbTitle(groupId, entry, root, groups) {
  const parent = entry?.groupId ? groups.find(g => g.id === entry.groupId) : root;
  const instance = parent?.nodes?.find(n => n.id === entry?.instanceId && n.type === 'group' && n.groupId === groupId);
  return instance?.title?.trim() || groups.find(g => g.id === groupId)?.name?.trim() || 'Group';
}
