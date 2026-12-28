import { resampleWorldTile } from './resample.js';
import { expandGroups } from '../../../groups/groups.js';
import { evaluateGraph, digestFingerprint } from '../../../core/graph.js';
import { getOperation } from '../../registry.js';
export function variationValue(spec, rule, x, y) {
    const index = y * 64 + x;
    let value = Number(rule.start);
    if (rule.mode === 'increment')
        value += index * Number(rule.step);
    if (rule.mode === 'random') {
        let h = Math.imul(index + 1, 2654435761) ^ Math.imul(Number(rule.seed) || 0, 1597334677);
        h = Math.imul(h ^ (h >>> 16), 2246822519);
        value += (Number(rule.end) - value) * (h >>> 0) / 4294967295;
    }
    if (!Number.isFinite(value))
        throw new Error('Invalid variation');
    value = Math.max(spec.min ?? -Infinity, Math.min(spec.max ?? Infinity, value));
    return spec.type === 'integer' ? Math.round(value) : value;
}
export function defaultWorldRules(graph, groups, source, seed) {
    const { specs } = prepareTile(graph, groups, source);
    return Object.fromEntries(specs.filter(s => ['integer', 'number'].includes(s.type) && /seed/i.test(s.id + ' ' + s.label)).map(s => [s.id, { mode: 'random', start: s.min ?? 0, end: s.max ?? 2147483647, seed }]));
}
// One bounded raw-tile store per caller-owned graph cache. No blended data enters it.
const stores = new WeakMap();
export function clearWorldTileStore(owner) { stores.delete(owner); }
export function worldTileStoreStats(owner) { const s = stores.get(owner); return { entries: s?.cache.size ?? 0, bytes: s?.bytes ?? 0, maxBytes: 16 * 1024 * 1024, maxEntries: 512 }; }
export function worldTileStore(owner) {
    if (!(owner instanceof Map))
        return undefined;
    if (!stores.has(owner) || owner.size === 0)
        stores.set(owner, { cache: new Map(), bytes: 0 });
    return stores.get(owner);
}
export function createWorldTileEvaluator(graph, groups, size, { maxBytes = 16 * 1024 * 1024, maxEntries = 512, store = { cache: new Map(), bytes: 0 }, captureTile, onTile } = {}) {
    // Capture compact semantic details from the same native evaluation used for the raster.
    // Notify once per painted tile, including cache hits, and never keep export
    // details in the shared preview cache.
    if (captureTile) store = { cache: new Map(), bytes: 0 };
    const cache = store.cache, plans = new Map();
    let hits = 0, misses = 0;
    function evaluate(source, x, y) {
        const planKey = JSON.stringify([source.node, source.output]);
        let plan = plans.get(planKey);
        if (!plan) {
            plan = prepareTile(graph, groups, source);
            plan.signature = digestFingerprint(JSON.stringify([plan.nodes, plan.connections, groups]));
            plans.set(planKey, plan);
        }
        const parameters = tileParameters(plan, source, x, y);
        const implicit = source.variationSeed !== undefined && !plan.specs.some(s => /seed/i.test(s.id + " " + s.label));
        const key = JSON.stringify([size, planKey, plan.signature, parameters, implicit ? [source.variationSeed, x, y] : null]);
        if (cache.has(key)) {
            const entry = cache.get(key);
            cache.delete(key);
            cache.set(key, entry);
            hits++;
            onTile?.(x, y, entry.details);
            return entry.result;
        }
        misses++;
        const { result: native, details } = runTile(plan, groups, parameters, implicit ? { seed: source.variationSeed, x, y } : null, captureTile);
        const result = resampleWorldTile(native, size);
        const cost = (result.data.byteLength ?? result.data.length * 8) + (details ? JSON.stringify(details).length * 2 : 0);
        if (cost <= maxBytes && maxEntries > 0) {
            while (cache.size && (store.bytes + cost > maxBytes || cache.size >= maxEntries)) {
                const k = cache.keys().next().value;
                store.bytes -= cache.get(k).cost;
                cache.delete(k);
            }
            cache.set(key, { result, cost, details });
            store.bytes += cost;
        }
        onTile?.(x, y, details);
        return result;
    }
    return { evaluate, stats: () => ({ hits, misses, entries: cache.size, bytes: store.bytes }) };
}
function prepareTile(graph, groups, source) {
    const original = graph.nodes.find(n => n.id === source.node);
    if (!original)
        throw new Error('Missing terrain source');
    const specs = original.type === 'group' ? groups.find(g => g.id === original.groupId)?.parameters ?? [] : getOperation(original.type).parameters;
    const ids = new Set([original.id]);
    let changed = true;
    while (changed) {
        changed = false;
        for (const e of graph.connections)
            if (ids.has(e.to.node) && !ids.has(e.from.node)) {
                ids.add(e.from.node);
                changed = true;
            }
    }
    if (graph.nodes.some(n => ids.has(n.id) && n.type === 'world'))
        throw new Error('World sources cannot depend on worlds');
    let terminal = '__world_tile__';
    while (ids.has(terminal))
        terminal += '_';
    return { original, specs, terminal, nodes: graph.nodes.filter(n => ids.has(n.id)), connections: [...graph.connections.filter(e => ids.has(e.to.node)), { from: { node: source.node, output: source.output }, to: { node: terminal, input: 'heightmap' } }] };
}
function tileParameters({ original, specs }, source, x, y) {
    const parameters = { ...original.parameters };
    for (const spec of specs)
        if (['integer', 'number'].includes(spec.type) && spec.id !== 'resolution' && source.rules?.[spec.id])
            parameters[spec.id] = variationValue(spec, source.rules[spec.id], x, y);
    return parameters;
}
function runTile({ original, terminal, nodes, connections }, groups, parameters, implicit, captureTile) {
    const draft = { nodes: [...nodes.map(n => ({ ...n, parameters: { ...(n.id === original.id ? parameters : n.parameters) } })), { id: terminal, type: 'output', parameters: {} }], connections };
    const expanded = expandGroups(draft, groups);
    for (const n of expanded.nodes) {
        if (n.type === 'world')
            throw new Error('Nested world source unsupported');
        if (implicit && getOperation(n.type).category === 'Generators') {
            for (const s of getOperation(n.type).parameters.filter(s => s.id === 'seed'))
                n.parameters = { ...n.parameters, seed: variationValue(s, { mode: 'random', start: s.min ?? 0, end: s.max ?? 2147483647, seed: implicit.seed }, implicit.x, implicit.y) };
        }
    }
    const evaluation = evaluateGraph(expanded, { outputNodeId: terminal });
    const { result } = evaluation;
    if (!result?.data || !result.width || !result.height)
        throw new Error('Source returned no heightmap');
    return { result, details: captureTile?.(expanded, evaluation, terminal) };
}
