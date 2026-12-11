import { evaluateGraph } from '../../../engine/core/graph.js';
import { evaluateGroupedGraph } from '../../../engine/groups/groups.js';
import { DiagnosticCache } from '../diagnostic-cache.js';
export const VERSION = '32.0';
export const SUITE = 1;
export const scenarios = ['noise', 'complex', 'groups', 'world', 'cache', 'previews', 'memory'];
const edge = (a, b, input = 'heightmap') => ({ from: { node: a, output: 'heightmap' }, to: { node: b, input } });
const noise = (id, r, seed = 42) => ({ id, type: 'noise', parameters: { resolution: r, seed } });
const transform = id => ({ id, type: 'transform', parameters: { invert: true } });
const instance = (id, groupId) => ({ id, type: 'group', groupId, parameters: {} });
export function makeBenchmark(kind, r) {
    if (!scenarios.includes(kind) || ![256, 512, 1024, 2048, 4096].includes(r))
        throw new Error('Invalid benchmark configuration');
    if (r > 1024 && !['noise', 'cache'].includes(kind))
        throw new Error('This scenario is limited to 1024 for memory safety');
    const nodes = [noise('n', r)], connections = [], groups = [];
    let last = 'n';
    if (kind === 'complex')
        for (let i = 0; i < 12; i++) {
            const id = 't' + i;
            nodes.push(transform(id));
            connections.push(edge(last, id));
            last = id;
        }
    if (kind === 'groups') {
        groups.push({ id: 'inner', nodes: [transform('t')], connections: [], inputs: [{ id: 'heightmap', to: { node: 't', input: 'heightmap' } }], outputs: [{ id: 'heightmap', from: { node: 't', output: 'heightmap' } }] }, { id: 'outer', nodes: [instance('a', 'inner'), instance('b', 'inner')], connections: [edge('a', 'b')], inputs: [{ id: 'heightmap', to: { node: 'a', input: 'heightmap' } }], outputs: [{ id: 'heightmap', from: { node: 'b', output: 'heightmap' } }] });
        nodes.push(instance('g', 'outer'));
        connections.push(edge(last, 'g'));
        last = 'g';
    }
    if (kind === 'world') {
        nodes.push(noise('b', r, 43), { id: 'w', type: 'world', parameters: { worldResolution: String(r), worldGrid: '4', worldBlend: 25, worldInputs: ['source-1', 'source-2'], worldLayout: JSON.stringify({ '0,0': { node: 'n', output: 'heightmap' }, '1,0': { node: 'b', output: 'heightmap' }, '0,1': { node: 'b', output: 'heightmap' }, '1,1': { node: 'n', output: 'heightmap' } }) } });
        connections.push(edge('n', 'w', 'source-1'), edge('b', 'w', 'source-2'));
        last = 'w';
    }
    if (['previews', 'memory'].includes(kind))
        for (let i = 1; i < 8; i++)
            nodes.push(noise('n' + i, r, 42 + i));
    nodes.push({ id: 'out', type: 'output', parameters: {} });
    connections.push(edge(last, 'out'));
    const graph = { nodes, connections };
    return cache => { if (['previews', 'memory'].includes(kind)) {
        for (const n of nodes.filter(n => n.type === 'noise'))
            evaluateGraph(graph, { cache, outputNodeId: n.id, outputPort: 'heightmap' });
    }
    else if (groups.length)
        evaluateGroupedGraph(graph, groups, { cache });
    else
        evaluateGraph(graph, { cache }); };
}
export function runBenchmark({ kind, resolution, runs = 5 }, progress = () => { }) {
    if (![3, 5, 9].includes(runs))
        throw new Error('Invalid run count');
    const run = makeBenchmark(kind, resolution), budget = (kind === 'memory' ? 8 : 256) * 1048576;
    const cache = () => new DiagnosticCache({ maxBytes: budget });
    run(cache()); // untimed warm-up
    const cold = [], warm = [];
    let diagnostics;
    for (let i = 0; i < runs; i++) {
        const c = cache();
        let t = performance.now();
        run(c);
        cold.push(performance.now() - t);
        t = performance.now();
        run(c);
        warm.push(performance.now() - t);
        diagnostics = c.stats();
        progress(i + 1, runs);
    }
    const median = a => [...a].sort((a, b) => a - b)[Math.floor(a.length / 2)];
    return { version: VERSION, suite: SUITE, kind, resolution, runs, budget, cold, warm, coldMedian: median(cold), warmMedian: median(warm), diagnostics, date: new Date().toISOString() };
}
