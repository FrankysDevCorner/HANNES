// Compare content independently of the IDs allocated during installation.
export function definitionSignature(groupId, groups) {
  const visit = (id, stack = []) => {
    if (stack.includes(id)) throw new Error('Recursive custom node');
    const group = groups.find(g => g.id === id);
    if (!group) throw new Error('Missing custom node definition');
    const {id: ignored, editorLayout, name, ...content} = group;
    return {...content, nodes: content.nodes.map(n => {
      if (n.type !== 'group') return n;
      const {groupId, libraryOrigin, ...rest} = n;
      return {...rest, definition: visit(groupId, [...stack,id])};
    })};
  };
  return JSON.stringify(visit(groupId));
}
