/** Exact dependency signatures, without raster allocation. Expanded groups expose
 * the actual output branch. Context-sensitive operations retain conservative refresh. */
export function previewSignature(graph, target) {
  const nodes = new Map(graph.nodes.map(n => [n.id,n]));
  const incoming = new Map();
  for (const c of graph.connections) {
    if (!incoming.has(c.to.node)) incoming.set(c.to.node, []);
    incoming.get(c.to.node).push(c);
  }
  const seen = new Set();
  const pending = [target];
  if (graph.nodes.some(n => n.type.startsWith('seamless-terrain') || (n.type === 'resolution-resample' && n.parameters?.mode === 'native'))) return null;
  while (pending.length) {
    const id = pending.pop();
    if (seen.has(id)) continue;
    const n = nodes.get(id);
    if (!n || ['world','terrain-composer','script-heightmap'].includes(n.type)) return null;
    seen.add(id);
    for (const c of incoming.get(id) ?? []) pending.push(c.from.node);
  }
  return JSON.stringify([
    graph.nodes.filter(n => seen.has(n.id)).map(n => [n.id,n.type,n.bypassed === true,n.parameters ?? {}]),
    graph.connections.filter(c => seen.has(c.to.node)),
  ]);
}

export function partitionPreviews(jobs, retained, signatureFor, reuseUnverifiable = () => false) {
  const bundles = new Map();
  for (const job of jobs) {
    const id = job.key.split(':')[1];
    if (!bundles.has(id)) bundles.set(id, []);
    bundles.get(id).push(job);
  }
  const pending = [], reused = [], signatures = new Map();
  for (const id of retained.keys()) if (!bundles.has(id)) retained.delete(id);
  for (const [id, bundle] of bundles) {
    const parts = bundle.map(signatureFor);
    const signature = parts.includes(null) ? null : JSON.stringify(parts);
    signatures.set(id, signature);
    const old = retained.get(id);
    if (old && (signature !== null ? old.signature === signature : old.signature === null && reuseUnverifiable(id,old))) reused.push([id, old]);
    else { retained.delete(id); pending.push(...bundle); }
  }
  return {pending,reused,signatures};
}
