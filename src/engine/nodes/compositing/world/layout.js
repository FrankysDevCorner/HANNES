// Sparse coordinate map; source references are local to the owning graph.
export function readWorldLayout(value = '{}') {
    try {
        const data = JSON.parse(value);
        return Object.fromEntries(Object.entries(data).filter(([k, v]) => /^\d+,\d+$/.test(k) && v && typeof v.node === 'string' && typeof v.output === 'string'));
    }
    catch {
        return {};
    }
}
export function paintWorld(layout, grid, x, y, radius, source) {
    for (let j = Math.max(0, y - radius); j <= Math.min(grid - 1, y + radius); j++)
        for (let i = Math.max(0, x - radius); i <= Math.min(grid - 1, x + radius); i++)
            if ((i - x) ** 2 + (j - y) ** 2 <= radius ** 2) {
                const key = `${i},${j}`;
                if (source)
                    layout[key] = { ...source };
                else
                    delete layout[key];
            }
}
export function resizeWorldLayout(layout, grid) { return Object.fromEntries(Object.entries(layout).filter(([k]) => k.split(',').every(v => Number(v) < grid))); }
