import { validateChannelPolicy } from './channel-policy.js';
/**
 * Experimental Phase-1 resolution planner. Pure, opt-in, and NOT wired into
 * graph evaluation, node registry, worker, UI, or export.
 * Input graph uses the existing {nodes, connections} structure.
 * `resample` is a virtual planning boundary, not a registered node type.
 */
const validModes = new Set(['native-preferred', 'resample-existing']);
const validSemantics = new Set(['heightmap', 'mask', 'vector-field', 'albedo', 'normal', 'bump', 'roughness', 'material']);
const integer = (n) => Number.isSafeInteger(n) && n >= 2;
const dimensions = (width, height) => ({ width, height });
const identity = (nodeId, width, height) => JSON.stringify([nodeId, width, height]);
export function planResolution(graph, { targetNodeId, request, capabilities = {}, definitions = null, edgeSemantics = null, channelPolicies = null } = {}) {
    if (!Array.isArray(graph?.nodes) || !Array.isArray(graph?.connections))
        throw new TypeError('graph requires nodes and connections arrays');
    if (!integer(request?.width) || !integer(request?.height) || !validModes.has(request?.mode))
        throw new TypeError('request requires valid width, height and mode');
    if (!['resample', 'error'].includes(request.fallback ?? 'resample'))
        throw new TypeError('invalid fallback');
    const nodes = new Map();
    for (const node of graph.nodes) {
        if (typeof node?.id !== 'string' || !node.id || nodes.has(node.id))
            throw new TypeError('node ids must be unique nonempty strings');
        nodes.set(node.id, node);
    }
    if (!nodes.has(targetNodeId))
        throw new Error('unknown target node');
    const incoming = new Map([...nodes.keys()].map((id) => [id, []]));
    const occupiedInputs = new Set();
    for (const edge of graph.connections) {
        const src = edge?.from?.node, dst = edge?.to?.node;
        if (!nodes.has(src) || !nodes.has(dst))
            throw new Error('invalid connection');
        if (typeof edge?.from?.output !== 'string' || !edge.from.output || typeof edge?.to?.input !== 'string' || !edge.to.input)
            throw new TypeError('connections require explicit nonempty output and input port names');
        const slot = JSON.stringify([dst, edge.to.input]);
        if (occupiedInputs.has(slot))
            throw new Error('multiple connections to the same input port');
        occupiedInputs.add(slot);
        incoming.get(dst).push({ nodeId: src, input: edge.to.input, output: edge.from.output });
    }
    for (const edges of incoming.values())
        edges.sort((a, b) => String(a.input).localeCompare(String(b.input)) || a.nodeId.localeCompare(b.nodeId));
    const operations = [], diagnostics = [], visited = new Set(), visiting = new Set();
    // Optional opt-in resampling contracts. Validate only: no raster operations.
    if (channelPolicies !== null && (typeof channelPolicies !== 'object' || Array.isArray(channelPolicies)))
        throw new TypeError('channelPolicies must be an object');
    // Opt-in metadata keyed by destination node and input port; never infer PBR
    // semantics from the registry's broad heightmap wire type.
    const semantics = edgeSemantics ?? {};
    if (typeof semantics !== 'object' || Array.isArray(semantics))
        throw new TypeError('edgeSemantics must be an object');
    const issue = (level, nodeId, code, message) => diagnostics.push({ level, nodeId, code, message });
    // Optional real registry port contract. Port `type` is the existing wire type,
    // not a guarantee of channel semantics (e.g. PBR normal/roughness are heightmap ports).
    if (definitions) {
        const byType = definitions instanceof Map ? definitions : new Map((Array.isArray(definitions) ? definitions : Object.values(definitions)).map(d => [d.type, d]));
        for (const edge of graph.connections) {
            const src = edge.from.node, dst = edge.to.node;
            const source = byType.get(nodes.get(src).type), destination = byType.get(nodes.get(dst).type);
            if (!source || !destination) {
                issue('error', dst, 'UNKNOWN_DEFINITION', 'Missing real node definition for a connected node');
                continue;
            }
            const output = source.outputs?.find(p => p.id === edge.from.output);
            const input = destination.inputs?.find(p => p.id === edge.to.input);
            if (!output)
                issue('error', src, 'UNKNOWN_OUTPUT_PORT', 'Output port not declared in real node registry');
            if (!input)
                issue('error', dst, 'UNKNOWN_INPUT_PORT', 'Input port not declared in real node registry');
            if (output && input && output.type !== input.type)
                issue('error', dst, 'PORT_TYPE_MISMATCH', `Port ${edge.to.input} expects ${input.type}, received ${output.type}`);
        }
    }
    for (const edge of graph.connections) {
        const dst = edge.to.node, port = edge.to.input;
        const semantic = semantics[dst]?.[port];
        if (semantic === undefined)
            continue;
        if (!validSemantics.has(semantic)) {
            issue('error', dst, 'INVALID_EDGE_SEMANTIC', `Unsupported semantic for ${port}`);
            continue;
        }
        const type = nodes.get(dst).type;
        const expected = type === 'pbr-material' && ['albedo', 'normal', 'bump', 'roughness'].includes(port)
            ? port : null;
        if (expected && semantic !== expected)
            issue('error', dst, 'CHANNEL_SEMANTIC_MISMATCH', `PBR input ${port} requires ${expected} semantics`);
        // Channel semantics are deliberately not used to change runtime behavior yet.
    }
    const capability = (node) => capabilities[node.type];
    const baseSize = (node, cap) => {
        const width = cap?.width ?? node.parameters?.resolution ?? node.parameters?.width;
        const height = cap?.height ?? node.parameters?.resolution ?? node.parameters?.height;
        return integer(width) && integer(height) ? dimensions(width, height) : null;
    };
    const visit = (id, wanted, mode) => {
        const key = identity(id, wanted.width, wanted.height) + ':' + mode;
        if (visited.has(key))
            return;
        if (visiting.has(key)) {
            issue('error', id, 'CYCLE', 'Graph cycle detected');
            return;
        }
        visiting.add(key);
        const node = nodes.get(id), cap = capability(node);
        const parents = incoming.get(id);
        if (cap?.inputPorts && parents.some(edge => !cap.inputPorts.includes(edge.input)))
            issue('error', id, 'UNKNOWN_INPUT_PORT', 'Connection uses an undeclared input port');
        if (parents.some(edge => { const parentCap = capability(nodes.get(edge.nodeId)); return parentCap?.outputPorts && !parentCap.outputPorts.includes(edge.output); }))
            issue('error', id, 'UNKNOWN_OUTPUT_PORT', 'Connection uses an undeclared source output port');
        if (node.bypassed === true) {
            issue('error', id, 'BYPASS_UNSUPPORTED', 'Bypassed nodes need explicit port semantics');
        }
        else if (node.type === 'seamless-terrain' || node.type === 'seamless-terrain-output') {
            issue('error', id, 'SEAMLESS_UNSUPPORTED', 'Seamless evaluation requires a separate planner contract');
        }
        else if (!cap || !['procedural', 'inherit', 'fixed', 'transform', 'output', 'merge'].includes(cap.behavior)) {
            issue('error', id, 'UNKNOWN_CAPABILITY', `No supported capability for ${node.type}`);
        }
        else if (cap.behavior === 'transform') {
            if (parents.length !== 1)
                issue('error', id, 'INPUT_ARITY', 'Resample boundary requires one input');
            else {
                const existing = mode === 'resample-existing';
                // In existing mode the upstream graph stays at its own configured size.
                const upstream = existing ? resolveConfiguredSize(parents[0].nodeId) : wanted;
                if (!upstream)
                    issue('error', id, 'UNKNOWN_SOURCE_SIZE', 'Cannot determine existing source dimensions');
                else
                    visit(parents[0].nodeId, upstream, existing ? 'resample-existing' : 'native-preferred');
                operations.push({ nodeId: id, action: existing ? 'resample' : 'pass-through', effectiveWidth: wanted.width, effectiveHeight: wanted.height, semantic: request.semantic ?? 'heightmap', reason: existing ? 'Explicit resampling of existing data' : 'Request native upstream evaluation; fallback occurs at fixed boundaries', cacheIdentity: identity(id, wanted.width, wanted.height) });
            }
        }
        else if (cap.behavior === 'procedural') {
            if (parents.length)
                issue('error', id, 'INPUT_ARITY', 'MVP procedural sources must not have inputs');
            const within = cap.supportsRequestedSize === true && wanted.width >= (cap.minWidth ?? 2) && wanted.height >= (cap.minHeight ?? 2) && wanted.width <= (cap.maxWidth ?? Infinity) && wanted.height <= (cap.maxHeight ?? Infinity) && (!cap.squareOnly || wanted.width === wanted.height);
            const original = baseSize(node, cap);
            if (mode === 'native-preferred' && within)
                operations.push({ nodeId: id, action: 'evaluate-native', effectiveWidth: wanted.width, effectiveHeight: wanted.height, semantic: request.semantic ?? 'heightmap', reason: 'Procedural source supports requested size', cacheIdentity: identity(id, wanted.width, wanted.height) });
            else if (original) {
                operations.push({ nodeId: id, action: 'evaluate-default', effectiveWidth: original.width, effectiveHeight: original.height, semantic: request.semantic ?? 'heightmap', reason: 'Configured source resolution', cacheIdentity: identity(id, original.width, original.height) });
                if (original.width !== wanted.width || original.height !== wanted.height)
                    fallback(id, wanted, 'Procedural source cannot natively satisfy request');
            }
            else
                issue('error', id, 'UNKNOWN_SOURCE_SIZE', 'Cannot determine procedural source dimensions');
        }
        else if (cap.behavior === 'fixed') {
            if (parents.length)
                issue('error', id, 'INPUT_ARITY', 'Fixed source must not have inputs');
            const original = baseSize(node, cap);
            if (!original)
                issue('error', id, 'UNKNOWN_SOURCE_SIZE', 'Fixed source dimensions missing');
            else {
                operations.push({ nodeId: id, action: 'evaluate-default', effectiveWidth: original.width, effectiveHeight: original.height, semantic: request.semantic ?? 'heightmap', reason: 'Fixed source dimensions', cacheIdentity: identity(id, original.width, original.height) });
                if (original.width !== wanted.width || original.height !== wanted.height)
                    fallback(id, wanted, 'Fixed source cannot be recalculated');
            }
        }
        else if (cap.behavior === 'merge') {
            // Explicit per-input resolution policy only. Never silently align material channels.
            const policies = cap.inputPolicies;
            if (!parents.length)
                issue('error', id, 'INPUT_ARITY', 'Merge requires connected inputs');
            if (!policies || typeof policies !== 'object' || Array.isArray(policies))
                issue('error', id, 'MISSING_INPUT_POLICIES', 'Merge requires explicit per-port policies');
            for (const edge of parents) {
                const policy = policies?.[edge.input];
                if (!policy || policy.resolution !== 'match-target' || !['heightmap', 'mask', 'vector-field'].includes(policy.semantic)) {
                    issue('error', id, 'UNSUPPORTED_INPUT_POLICY', `No supported resolution policy for input ${edge.input}`);
                    continue;
                }
                const edgeSemantic = semantics[id]?.[edge.input] ?? request.semantic ?? 'heightmap';
                if (edgeSemantic !== policy.semantic) {
                    issue('error', id, 'SEMANTIC_MISMATCH', `Input ${edge.input} expects ${policy.semantic}`);
                    continue;
                }
                if (mode === 'resample-existing' && capability(nodes.get(edge.nodeId))?.behavior !== 'transform') {
                    const configured = resolveConfiguredSize(edge.nodeId);
                    if (!configured || configured.width !== wanted.width || configured.height !== wanted.height) {
                        issue('error', id, 'MISSING_RESAMPLE_BOUNDARY', `Input ${edge.input} requires an explicit resample boundary`);
                        continue;
                    }
                }
                visit(edge.nodeId, wanted, mode);
            }
            operations.push({ nodeId: id, action: 'pass-through', effectiveWidth: wanted.width, effectiveHeight: wanted.height, semantic: request.semantic ?? 'heightmap', reason: 'Explicit per-input match-target resolution policies', cacheIdentity: identity(id, wanted.width, wanted.height) });
        }
        else {
            if (parents.length !== 1)
                issue('error', id, 'INPUT_ARITY', 'MVP inherit/output nodes require exactly one input; multi-input merges are unsupported');
            else
                visit(parents[0].nodeId, wanted, mode);
            if (mode === 'resample-existing' && parents.length === 1 && capability(nodes.get(parents[0].nodeId))?.behavior !== 'transform') {
                const configured = resolveConfiguredSize(parents[0].nodeId);
                if (!configured || configured.width !== wanted.width || configured.height !== wanted.height)
                    issue('error', id, 'MISSING_RESAMPLE_BOUNDARY', 'Existing-size propagation requires an explicit resample boundary before changing dimensions');
            }
            operations.push({ nodeId: id, action: 'pass-through', effectiveWidth: wanted.width, effectiveHeight: wanted.height, semantic: request.semantic ?? 'heightmap', reason: 'Single-input resolution propagation', cacheIdentity: identity(id, wanted.width, wanted.height) });
        }
        visiting.delete(key);
        visited.add(key);
    };
    function resolveConfiguredSize(id, seen = new Set()) {
        if (seen.has(id))
            return null;
        seen.add(id);
        const node = nodes.get(id), cap = capability(node);
        if (!cap)
            return null;
        if (cap.behavior === 'fixed' || cap.behavior === 'procedural')
            return baseSize(node, cap);
        const parents = incoming.get(id);
        return parents.length === 1 ? resolveConfiguredSize(parents[0].nodeId, seen) : null;
    }
    function fallback(id, wanted, reason) {
        if ((request.fallback ?? 'resample') === 'error')
            issue('error', id, 'NATIVE_UNAVAILABLE', reason);
        else if (request.semantic && !['heightmap', 'mask', 'vector-field'].includes(request.semantic))
            issue('error', id, 'SEMANTIC_UNSUPPORTED', 'Resampling semantic is not supported by Phase 1');
        else {
            operations.push({ nodeId: id, action: 'resample', effectiveWidth: wanted.width, effectiveHeight: wanted.height, semantic: request.semantic ?? 'heightmap', reason, cacheIdentity: identity(id, wanted.width, wanted.height) });
            issue('warning', id, 'RESAMPLE_FALLBACK', reason);
        }
    }
    visit(targetNodeId, dimensions(request.width, request.height), request.mode);
    if (channelPolicies !== null) {
        for (const operation of operations.filter(op => op.action === 'resample')) {
            const policy = channelPolicies[operation.semantic];
            const result = validateChannelPolicy(operation.semantic, policy);
            if (!result.valid)
                issue('error', operation.nodeId, result.code, `Invalid ${operation.semantic} resampling contract`);
            else
                operation.resampleMethod = result.method;
        }
    }
    return { targetNodeId, request: { ...request }, operations, diagnostics, valid: !diagnostics.some(d => d.level === 'error') };
}
