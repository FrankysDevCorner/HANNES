import { definitionForNode } from "../../engine/groups/group-authoring.js";
import { installLibraryEntry, makeLibraryEntry } from './library.js';
import { reviseLibraryEntry } from './identity.js';
import { expandGroups } from '../../engine/groups/groups.js';
import { definitionSignature } from "./definition-signature.js";
export function sourceEntry(node, entries) {
    return node?.type === 'group' && entries.find(e => e.libraryId === node.libraryOrigin?.libraryId && node.libraryOrigin?.libraryId);
}
export function availableUpdate(node, entries) {
    const entry = sourceEntry(node, entries);
    return entry && entry.revision > node.libraryOrigin.revision ? entry : null;
}
export function locallyChanged(node, groups) {
    return node.libraryOrigin?.definitionSignature !== definitionSignature(node.groupId, groups);
}
export function publishDefinition(node, groups, previous, layout) {
    const next = makeLibraryEntry(node.groupId, groups, { name: previous.name, description: previous.description, instanceParameters: node.parameters, appearance: node.appearance, layout });
    return reviseLibraryEntry(previous, { ...previous, ...next, category: previous.category, visible: previous.visible, defaultInsertionMode: previous.defaultInsertionMode });
}
function interfaceKey(group) {
    return JSON.stringify(['inputs', 'outputs', 'parameters'].map(key => (group[key] ?? []).map(p => [p.id, p.type, p.min, p.max, p.step, p.options]).sort((a, b) => a[0].localeCompare(b[0]))));
}
export function planLibraryUpdate(graph, groups, parentId, nodeId, entry) {
    const nextGraph = structuredClone(graph), nextGroups = structuredClone(groups);
    const parent = parentId ? nextGroups.find(g => g.id === parentId) : nextGraph;
    const node = parent.nodes.find(n => n.id === nodeId);
    if (!availableUpdate(node, [entry]))
        throw new Error('No library update available');
    const old = nextGroups.find(g => g.id === node.groupId);
    const installed = installLibraryEntry(entry, nextGroups);
    const root = installed.groups.find(g => g.id === installed.rootGroupId);
    if (interfaceKey(definitionForNode(node, nextGroups)) !== interfaceKey(definitionForNode({ ...node, groupId: root.id }, [...nextGroups, ...installed.groups])))
        throw new Error('Update blocked: the node interface has changed. Insert the updated node separately.');
    root.name = entry.name;
    node.groupId = root.id;
    node.libraryOrigin = { libraryId: entry.libraryId, revision: entry.revision, definitionSignature: definitionSignature(root.id, installed.groups) };
    nextGroups.push(...installed.groups);
    const obsolete = new Set();
    function collect(id) { if (obsolete.has(id))
        return; obsolete.add(id); for (const n of nextGroups.find(g => g.id === id)?.nodes ?? [])
        if (n.type === 'group')
            collect(n.groupId); }
    collect(old.id);
    const keep = new Set();
    function retain(id) { if (keep.has(id))
        return; keep.add(id); for (const n of nextGroups.find(g => g.id === id)?.nodes ?? [])
        if (n.type === 'group')
            retain(n.groupId); }
    for (const g of nextGroups)
        if (!obsolete.has(g.id))
            retain(g.id);
    for (const n of nextGraph.nodes)
        if (n.type === 'group')
            retain(n.groupId);
    const resultGroups = nextGroups.filter(g => keep.has(g.id));
    if (resultGroups.length > 200)
        throw new Error('Update exceeds project group limit');
    expandGroups(nextGraph, resultGroups);
    return { graph: nextGraph, groups: resultGroups, installed: installed.groups };
}
