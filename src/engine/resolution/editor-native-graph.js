import { inspectNativeChain, isNativeGenerator } from "./native-capabilities.js";
import { indexUpstreamGraph } from "./upstream-graph.js";
/** Conservative native resolution graph preparation.
 * A native branch receives its own supported upstream raster graph.
 * Cloning prevents resolution requests from modifying sibling branches.
 * This remains opt-in and deliberately rejects unsupported processors.
 */
export function prepareNativeResampleGraph(graph) {
  if (!graph?.nodes?.length || !Array.isArray(graph.connections)) return graph;
  const native = graph.nodes.filter(n => n.type === 'resolution-resample' && n.parameters?.mode === 'native');
  if (!native.length) return graph;
  const index = indexUpstreamGraph(graph);
  const {nodes} = index;
  const resultNodes = graph.nodes.map(n => ({...n, parameters: {...n.parameters}}));
  const resultEdges = graph.connections.map(c => ({...c, from:{...c.from}, to:{...c.to}}));
  const reserved = new Set(nodes.keys());
  const newId = (base) => {
    let id = base, i = 1;
    while (reserved.has(id)) id = `${base}_${i++}`;
    reserved.add(id);
    return id;
  };
  // Reuse a prepared chain only when the complete upstream graph and target size match.
  // The shared IDs let the existing evaluation cache reuse intermediate rasters.
  const sharedGraphs = new Map();
  for (const resample of native) {
    const eligibility = inspectNativeChain(graph, resample.id, index);
    if (!eligibility.allowed) throw new Error(`Native Resample does not yet support this chain: ${eligibility.reason}`);
    const size = resample.parameters?.resolution ?? 512;
    if (!Number.isSafeInteger(size) || size < 2 || size > 4096)
      throw new RangeError('Native Resample target resolution must be 2–4096');
    const {chain, connections} = eligibility;
    const graphKey = JSON.stringify([size, chain.map(source => source.id)]);
    let copies = sharedGraphs.get(graphKey);
    if (!copies) {
      copies = new Map();
      for (const source of chain) {
        const id = newId(`${source.id}__native_${resample.id}`);
        copies.set(source.id, id);
        resultNodes.push({
          ...source, id,
          parameters: {...source.parameters, ...(isNativeGenerator(source.type) && index.incoming.get(source.id).length === 0 ? {resolution:size} : {})},
        });
      }
      for (const old of connections) {
        if (old.to.node === resample.id) continue;
        resultEdges.push({...old, from:{...old.from,node:copies.get(old.from.node)},to:{...old.to,node:copies.get(old.to.node)}});
      }
      sharedGraphs.set(graphKey, copies);
    }
    const originalEdge = resultEdges.find(c => c.to.node === resample.id && c.to.input === 'heightmap');
    originalEdge.from.node = copies.get(originalEdge.from.node);
    const prepared = resultNodes.find(n => n.id === resample.id);
    prepared.parameters.mode = 'existing';
  }
  return {...graph,nodes:resultNodes,connections:resultEdges};
}
