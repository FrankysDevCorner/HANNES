import { getNativeDefinition } from '../nodes/registry.js';
import { nativeInputPorts } from './native-input-policy.js';
import { indexUpstreamGraph, analyzeUpstreamGraph } from './upstream-graph.js';
export const nativeCategory = type => getNativeDefinition(type)?.native?.category ?? 'B';
export const nativeStatus = type => { const n = getNativeDefinition(type)?.native; return n?.status ?? (n?.implemented ? 'native' : 'unsupported'); };
export const nativeImplemented = type => getNativeDefinition(type)?.native?.implemented === true;
export const isNativeGenerator = type => getNativeDefinition(type)?.native?.generator === true;
export const validNativeOutput = (node, port) => getNativeDefinition(node?.type)?.outputs.some(p => p.id === port && ['heightmap','vector-field','material'].includes(p.type)) ?? false;
/** Shared upstream raster policy for editor and runtime. */
export function inspectNativeChain(graph, resampleId, index = null) {
  const reject = reason => ({allowed:false, reason});
  let analysis;
  try {
    index ??= indexUpstreamGraph(graph);
    analysis = analyzeUpstreamGraph(index, resampleId);
  } catch (error) { return reject(error.message); }
  const {nodes, incoming} = index;
  const chain = analysis.order.slice(0, -1);
  for (const node of analysis.order) {
    const target = node.id === resampleId;
    if (!target) {
      if (node.bypassed) return reject('Missing or bypassed upstream node');
      if ((node.parameters?.resolutionMode === 'Custom' && incoming.get(node.id).length) ||
          (node.parameters?.maskResolution && node.parameters.maskResolution !== 'Input'))
        return reject(`${node.type}: explicit custom resolution boundary; use Existing`);
      if (!nativeImplemented(node.type)) return reject(`${node.type}: category ${nativeCategory(node.type)}, Native support not implemented yet`);
      if (node.type.startsWith('reroute-') && node.parameters?.enabled === false) return reject('Disabled reroute blocks Native');
    }
    const edges = incoming.get(node.id);
    const ports = target ? ['heightmap'] : nativeInputPorts(node, edges);
    if (edges.length !== ports.length || !ports.every(port => edges.some(edge => edge.to.input === port)))
      return reject(`${node.type}: Native requires connected inputs: ${ports.join(', ')}`);
    if (edges.some(edge => {
      const source = getNativeDefinition(nodes.get(edge.from.node)?.type)?.outputs.find(p => p.id === edge.from.output);
      const input = getNativeDefinition(node.type)?.inputs.find(p => p.id === edge.to.input);
      return !source || !input || source.type !== input.type || !validNativeOutput(nodes.get(edge.from.node), edge.from.output) || edge.vectorResolution !== undefined;
    }))
      return reject(`${node.type}: unsupported Native output port`);
  }
  return {allowed:true, reason:'Native supported for this graph', chain, connections:analysis.edges};
}
export function nativeEligibility(graph, resampleId) {
  const {allowed, reason} = inspectNativeChain(graph, resampleId);
  return {allowed, reason};
}
