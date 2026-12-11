// Match whole filename tokens, never substrings of material names.
const aliases = { albedo: ['albedo', 'color', 'diff', 'diffuse', 'basecolor', 'base_color'], normal: ['normal', 'nor', 'normalgl', 'normaldx', 'nor_gl', 'nor_dx', 'normal_gl', 'normal_dx'], roughness: ['rough', 'roughness'], height: ['height', 'disp', 'displacement'], ao: ['ao', 'ambientocclusion', 'ambient_occlusion'], metallic: ['metal', 'metallic', 'metalness'] };
export function detectPbrChannel(name) {
    const stem = name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const matches = Object.entries(aliases).filter(([, words]) => words.some(w => new RegExp(`(?:^|_)${w}(?:_|$)`).test(stem))).map(([k]) => k);
    if (matches.length !== 1)
        return null;
    const dx = /(?:^|_)(?:normal|nor)_?dx(?:_|$)/.test(stem), gl = /(?:^|_)(?:normal|nor)_?gl(?:_|$)/.test(stem);
    if (dx && gl)
        return null;
    return { channel: matches[0], normalConvention: dx ? 'directx' : 'opengl' };
}
export function planPbrImport(entries) {
    const groups = new Map(), warnings = [];
    for (const entry of entries) {
        const match = detectPbrChannel(entry.name);
        if (!match) {
            warnings.push(`Unassigned: ${entry.name}`);
            continue;
        }
        const group = groups.get(match.channel) || [];
        group.push({ ...entry, ...match });
        groups.set(match.channel, group);
    }
    const channels = {};
    let normalConvention = 'opengl';
    for (const [key, group] of groups) {
        if (group.length !== 1) {
            warnings.push(`Multiple candidates for ${key}: ${group.map(x => x.name).join(', ')}`);
            continue;
        }
        channels[key] = group[0].id;
        if (key === 'normal')
            normalConvention = group[0].normalConvention;
    }
    return { channels, normalConvention, warnings };
}
