export function readStudioSettings(raw) {
    let data;
    try {
        data = JSON.parse(raw ?? '{}');
    }
    catch {
        data = {};
    }
    if (!data || typeof data !== 'object')
        data = {};
    const count = Number(data.regionCount);
    return { regionCount: Number.isInteger(count) && count >= 1 && count <= 128 ? count : 8, outputs: Array.isArray(data.outputs) ? data.outputs.filter(e => e && typeof e.node === 'string' && typeof e.output === 'string').map(e => ({ node: e.node, output: e.output, enabled: e.enabled !== false, weight: Number.isFinite(e.weight) ? Math.max(0, Math.min(100, e.weight)) : 1, ...(e.rules && typeof e.rules === 'object' && !Array.isArray(e.rules) ? { rules: e.rules } : {}) })) : [] };
}
export function serializeStudioSettings(regionCount, entries, rules) {
    return JSON.stringify(readStudioSettings(JSON.stringify({ regionCount: Number(regionCount), outputs: entries.map(e => ({ node: e.source.node, output: e.source.output, enabled: e.enabled, weight: Number(e.weight.value), rules: rules.get(JSON.stringify([e.source.node, e.source.output])) })) })));
}
