/** Match the existing comparison panel's first-heightmap-output semantics.
 * Do not guess which input is primary for multi-input nodes. */
export function comparisonPair(graph, id, definition) {
  const node = graph.nodes.find(n => n.id === id);
  if (!node || id === '__group_input__' || id === '__group_output__') return null;
  const def = definition(node);
  if (!def?.outputs?.some(p => p.type === 'heightmap')) return null;
  const inputs = def.inputs?.filter(p => p.type === 'heightmap') ?? [];
  if (inputs.length !== 1) return null;
  const links = graph.connections.filter(c => c.to.node === id && c.to.input === inputs[0].id);
  if (links.length !== 1) return null;
  const source = graph.nodes.find(n => n.id === links[0].from.node);
  if (!source || source.id === '__group_input__' || source.id === '__group_output__') return null;
  const port = definition(source)?.outputs?.find(p => p.type === 'heightmap');
  if (!port || port.id !== links[0].from.output) return null;
  return { before: source.id, after: id };
}
