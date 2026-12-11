import { normalizeScriptOutputs } from './script-outputs.js';
/** Stable port IDs are separate from editable JavaScript aliases. */
const validName = /^[A-Za-z_$][\w$]*$/;
const forbidden = new Set(['__proto__', 'prototype', 'constructor', 'heightmap', 'terrainB']);
export function normalizeScriptInputs(inputs) {
    if (inputs == null)
        return [];
    if (!Array.isArray(inputs) || inputs.length > 30)
        throw new Error('At most 30 custom heightmap inputs are supported');
    const ids = new Set(['heightmap', 'terrainB']);
    const names = new Set(['heightmap', 'terrainB']);
    return inputs.map(item => {
        const id = String(item?.id ?? '');
        const name = String(item?.name ?? '').trim();
        if (!/^script-in-[a-zA-Z0-9_-]+$/.test(id) || ids.has(id))
            throw new Error(`Invalid or duplicate script input ID: ${id}`);
        if (!validName.test(name) || forbidden.has(name) || names.has(name))
            throw new Error(`Invalid or duplicate script input name: ${name}`);
        ids.add(id);
        names.add(name);
        return { id, name, optional: item.optional !== false };
    });
}
export function scriptDefinition(node, base) {
    if (node?.type !== 'script-heightmap')
        return base;
    const custom = normalizeScriptInputs(node.parameters?.scriptInputs).map(p => ({ id: p.id, label: p.name, type: 'heightmap', optional: p.optional }));
    return { ...base, inputs: node.parameters?.scriptInputMode === 'custom' ? custom : [...base.inputs, ...custom], outputs: [...base.outputs, ...normalizeScriptOutputs(node.parameters?.scriptOutputs).map(p => ({ id: p.id, label: p.name, type: 'heightmap' }))] };
}
