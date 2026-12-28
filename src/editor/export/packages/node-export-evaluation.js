import { expandGroups } from '../../../engine/groups/groups.js';
import { definitionForNode } from '../../../engine/groups/group-authoring.js';
import { evaluateGraph, isPreviewTarget } from '../../../engine/core/graph.js';
import { evaluateScriptGraph } from '../../../engine/script/script-graph-evaluation.js';
import { nodeDisplayNames } from './node-display-names.js';
export function planNodeExport(graph, groups, nodeId, instancePath = [], { includeDisplayNames = false } = {}) {
    let local = graph;
    for (const id of instancePath) {
        const instance = local.nodes.find(n => n.id === id);
        local = groups.find(g => g.id === instance?.groupId);
        if (!local)
            throw Error('Group instance not found.');
    }
    const node = local.nodes.find(n => n.id === nodeId);
    if (!node)
        throw Error('Node not found.');
    const definition = definitionForNode(node, groups);
    const terminal = isPreviewTarget(node);
    const ports = terminal ? [{ id: 'heightmap', label: 'Evaluated terrain', type: 'heightmap' }] : definition.outputs;
    const expanded = expandGroups(graph, groups, !instancePath.length && !terminal ? ports.map(p => ({ node: nodeId, output: p.id })) : null);
    const prefix = instancePath.length ? instancePath.join('/') + '/' : '';
    function resolve(n, p, scope, pre) {
        if (n.type !== 'group')
            return { node: pre + n.id, output: p };
        const group = groups.find(g => g.id === n.groupId), ref = group.outputs.find(o => o.id === p).from;
        return resolve(group.nodes.find(x => x.id === ref.node), ref.output, group, pre + n.id + '/');
    }
    const refs = terminal ? [{ node: prefix + nodeId, output: undefined }] : expanded.resolvedOutputs ?? ports.map(p => resolve(node, p.id, local, prefix));
    const pending = refs.map(r => r.node), visited = new Set();
    let usesScript = false;
    while (pending.length) {
        const id = pending.pop();
        if (visited.has(id))
            continue;
        visited.add(id);
        if (expanded.nodes.find(n => n.id === id)?.type === 'script-heightmap')
            usesScript = true;
        for (const e of expanded.connections)
            if (e.to.node === id)
                pending.push(e.from.node);
    }
    if (usesScript && expanded.nodes.some(n => visited.has(n.id) && ['seamless-terrain', 'seamless-terrain-output'].includes(n.type) && Number(n.parameters?.gridSize ?? 1) > 1))
        throw Error('Multi-tile seamless export with Script Nodes is not supported. Bake the script result to a heightmap first.');
    return { ...(includeDisplayNames ? { displayNames: nodeDisplayNames(graph,groups) } : {}), node, definition: { ...definition, outputs: ports }, graph: expanded, refs, terminal, usesScript, source: { instancePath, inputs: local.connections.filter(e => e.to.node === nodeId) } };
}
export async function evaluateNodeExport(plan, { runScript, signal } = {}) {
    const results = new Map(), evaluations = new Map();
    for (const [i, ref] of plan.refs.entries()) {
        const target = plan.graph.nodes.find(n => n.id === ref.node);
        if (target?.type.startsWith('reroute-') && target.parameters?.enabled === false) {
            results.set(plan.definition.outputs[i].id, undefined);
            continue;
        }
        let evaluation = evaluations.get(ref.node);
        if (!evaluation) {
            const options = { outputNodeId: ref.node, outputPort: ref.output };
            evaluation = plan.usesScript ? await evaluateScriptGraph(plan.graph, { ...options, runScript, signal }) : evaluateGraph(plan.graph, options);
            evaluations.set(ref.node, evaluation);
        }
        results.set(plan.definition.outputs[i].id, plan.terminal ? evaluation.result : evaluation.nodeOutputs.get(ref.node)?.get(ref.output));
    }
    return results;
}
