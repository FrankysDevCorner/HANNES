// Weighted, seeded region assignment. Coordinates remain stable for a given grid.
export function randomWorldLayout(grid, sources, seed = 42, regions = 8, existing = {}, fillOnly = false) {
    if (!Number.isInteger(grid) || grid < 1 || grid > 64)
        throw new Error('Invalid grid');
    const choices = sources.filter(s => Number.isFinite(s.weight) && s.weight > 0);
    if (!choices.length)
        throw new Error('Enable at least one terrain source');
    if (!Number.isInteger(seed) || !Number.isInteger(regions) || regions < 1 || regions > 128)
        throw new Error('Invalid seed or region count');
    let state = seed >>> 0;
    const random = () => { state = (state + 0x6D2B79F5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const total = choices.reduce((a, s) => a + s.weight, 0);
    const pick = () => { let r = random() * total; for (const s of choices) {
        r -= s.weight;
        if (r < 0)
            return s.source;
    } return choices.at(-1).source; };
    const centers = Array.from({ length: regions }, () => ({ x: random() * grid, y: random() * grid, source: pick() }));
    const layout = fillOnly ? structuredClone(existing) : {};
    for (let y = 0; y < grid; y++)
        for (let x = 0; x < grid; x++) {
            const key = `${x},${y}`;
            if (fillOnly && layout[key])
                continue;
            let best = Infinity, source;
            for (const c of centers) {
                const d = (x + .5 - c.x) ** 2 + (y + .5 - c.y) ** 2;
                if (d < best) {
                    best = d;
                    source = c.source;
                }
            }
            layout[key] = structuredClone(source);
        }
    return layout;
}
