/** Opt-in 0.79.3 vector pilot. Configured raster size only; not native-capability approval. */
import { evaluateGraph } from '../core/graph.js';
import { serializeTypedWorkerResult, deserializeTypedWorkerResult } from './typed-worker-result.js';
import { getOperation } from '../nodes/registry.js';

export function runVectorPilot(request, { evaluatedResult } = {}) {
  const graph = request?.graph;
  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.connections) || graph.nodes.length !== 3 || graph.connections.length !== 2)
    throw new TypeError('vector pilot requires exactly Directional Field -> Vector Magnitude -> Output');
  const [source] = graph.nodes.filter(n => n.type === 'directional-field');
  const [magnitude] = graph.nodes.filter(n => n.type === 'vector-magnitude');
  const [output] = graph.nodes.filter(n => n.type === 'output');
  if (!source || !magnitude || !output || new Set(graph.nodes.map(n => n.id)).size !== 3 || graph.nodes.some(n => n.bypassed))
    throw new Error('unsupported vector pilot nodes');
  if (request.outputNodeId !== output.id) throw new Error('vector pilot output mismatch');
  const expected = new Set([`${source.id}:vector>${magnitude.id}:vector`, `${magnitude.id}:heightmap>${output.id}:heightmap`]);
  const edges = graph.connections.map(c => `${c?.from?.node}:${c?.from?.output}>${c?.to?.node}:${c?.to?.input}`);
  if (new Set(edges).size !== 2 || edges.some(e => !expected.has(e))) throw new Error('unsupported vector pilot wiring');
  const resolution = source.parameters?.resolution ?? getOperation('directional-field').parameters.find(p => p.id === 'resolution').default;
  if (!Number.isSafeInteger(resolution) || resolution < 2 || resolution > 4096) throw new RangeError('unsupported vector pilot resolution');
  const raster = evaluatedResult === undefined
    ? evaluateGraph(graph, {outputNodeId:output.id}).result
    : evaluatedResult;
  const result = serializeTypedWorkerResult(raster, 'heightmap');
  if (result.width !== resolution || result.height !== resolution) throw new Error('unexpected vector pilot result dimensions');
  return {nodeId:output.id, ...result};
}

export function unpackVectorPilot(envelope) {
  if (envelope?.type !== 'heightmap') throw new TypeError('vector pilot expects heightmap output');
  return deserializeTypedWorkerResult(envelope);
}
