/** Convert explicit per-connection vector resolution requests into executable plans.
 * Pure and shared by browser worker and main-thread fallback. No implicit resizing.
 */
import { getOperation } from '../nodes/registry.js';
import { planResolution } from './planner.js';
export function autoVectorResolutionBoundaries(graph) {
    const result = Object.create(null);
    if (!Array.isArray(graph?.connections) || !Array.isArray(graph?.nodes))
        return result;
    const nodes = new Map(graph.nodes.map(node => [node.id, node]));
    for (const edge of graph.connections) {
        const request = edge.vectorResolution;
        if (request === undefined)
            continue;
        const source = nodes.get(edge.from?.node);
        const target = nodes.get(edge.to?.node);
        if (!source || !target)
            throw new Error('vector resolution references unknown node');
        const output = getOperation(source.type).outputs.find(port => port.id === edge.from.output);
        const input = getOperation(target.type).inputs.find(port => port.id === edge.to.input);
        if (output?.type !== 'vector-field' || input?.type !== 'vector-field')
            throw new TypeError('vector resolution requires connected vector-field ports');
        const { width, height, method = 'bilinear' } = request ?? {};
        if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 2 || height < 2 || width > 4096 || height > 4096)
            throw new RangeError('vector resolution dimensions must be 2–4096');
        if (!['nearest', 'bilinear'].includes(method))
            throw new TypeError('unsupported vector resolution interpolation');
        // Follow only explicitly dimension-preserving heightmap operations.
        // Unknown transforms (crop, repeat, warp, etc.) must not be guessed.
        const preserving = new Set(['remap']);
        const visited = new Set();
        function fixedHeightmapResolution(node, outputPort) {
            if (!node || visited.has(node.id))
                throw new Error('vector source resolution chain is cyclic or unavailable');
            visited.add(node.id);
            const definition = getOperation(node.type);
            if (definition.outputs.find(port => port.id === outputPort)?.type !== 'heightmap')
                throw new TypeError('vector source requires a heightmap output');
            if (preserving.has(node.type)) {
                const upstream = graph.connections.filter(connection => connection.to?.node === node.id && connection.to?.input === 'heightmap');
                if (upstream.length !== 1 || upstream[0].vectorResolution !== undefined)
                    throw new Error('automatic vector resolution requires an unambiguous heightmap chain');
                return fixedHeightmapResolution(nodes.get(upstream[0].from?.node), upstream[0].from?.output);
            }
            if (definition.inputs.length !== 0)
                throw new Error('automatic vector resolution requires a fixed-size heightmap generator');
            const resolution = node.parameters?.resolution ?? definition.parameters?.find(p => p.id === 'resolution')?.default;
            if (!Number.isSafeInteger(resolution) || resolution < 2 || resolution > 4096)
                throw new RangeError('vector source resolution unavailable');
            return resolution;
        }
        let original;
        if (source.type === 'gradient-field' || source.type === 'curl-field') {
            const incomingHeight = graph.connections.filter(connection => connection.to?.node === source.id && connection.to?.input === 'heightmap');
            if (incomingHeight.length !== 1)
                throw new Error('vector source heightmap connection unavailable');
            const heightEdge = incomingHeight[0];
            original = fixedHeightmapResolution(nodes.get(heightEdge.from?.node), heightEdge.from?.output);
        }
        else {
            const sourceDef = getOperation(source.type);
            if (sourceDef.inputs.length !== 0)
                throw new Error('automatic vector resolution requires a known-size vector source');
            original = source.parameters?.resolution ?? sourceDef.parameters?.find(p => p.id === 'resolution')?.default;
            if (!Number.isSafeInteger(original) || original < 2 || original > 4096)
                throw new RangeError('vector source resolution unavailable');
        }
        const virtualGraph = { nodes: [{ id: source.id, type: 'vector-source', parameters: { resolution: original } }, { id: '__vector_boundary__', type: 'vector-resample' }], connections: [{ from: { node: source.id, output: edge.from.output }, to: { node: '__vector_boundary__', input: 'vector' } }] };
        const plan = planResolution(virtualGraph, {
            targetNodeId: '__vector_boundary__',
            request: { width, height, mode: 'resample-existing', semantic: 'vector-field' },
            capabilities: { 'vector-source': { behavior: 'fixed', width: original, height: original }, 'vector-resample': { behavior: 'transform' } },
            channelPolicies: { 'vector-field': { method } },
        });
        if (!plan.valid)
            throw new Error(`vector resolution plan rejected: ${plan.diagnostics.map(d => d.code).join(', ')}`);
        result[`${target.id}:${edge.to.input}`] = { sourceNodeId: source.id, sourcePort: edge.from.output, plan };
    }
    return result;
}
