const clamp = v => Math.max(0, Math.min(1, v));
function hash(n) { let x = n | 0; x = Math.imul(x ^ (x >>> 16), 0x7feb352d); x = Math.imul(x ^ (x >>> 15), 0x846ca68b); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }
export function repulsiveCraters(map, p = {}) {
    const w = map?.width, h = map?.height, n = w * h;
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 2 || h < 2 || !(map.data instanceof Float32Array) || map.data.length !== n)
        throw new TypeError("Repulsive Craters requires a valid heightmap");
    const seed = Math.trunc(Number(p.seed ?? 42)), count = Math.max(1, Math.min(120, Math.round(Number(p.count ?? 18)))), radius = Math.max(0.005, Math.min(.25, Number(p.radius ?? .07))), repulsion = clamp(Number(p.repulsion ?? .7)), depth = clamp(Number(p.depth ?? .25)), rim = clamp(Number(p.rim ?? .12));
    const centers = Array.from({ length: count }, (_, i) => ({ x: .05 + .9 * hash(seed + i * 31 + 1), y: .05 + .9 * hash(seed + i * 31 + 2), r: radius * (.65 + .7 * hash(seed + i * 31 + 3)) }));
    for (let iter = 0; iter < 6; iter++) {
        const shifts = centers.map(() => ({ x: 0, y: 0 }));
        for (let i = 0; i < count; i++)
            for (let j = i + 1; j < count; j++) {
                const a = centers[i], b = centers[j], dx = a.x - b.x, dy = a.y - b.y, dist = Math.hypot(dx, dy), limit = (a.r + b.r) * 1.6;
                if (dist >= limit)
                    continue;
                const angle = hash(seed + i * 997 + j) * Math.PI * 2, ux = dist > 1e-7 ? dx / dist : Math.cos(angle), uy = dist > 1e-7 ? dy / dist : Math.sin(angle), push = (limit - dist) * repulsion * .16;
                shifts[i].x += ux * push;
                shifts[i].y += uy * push;
                shifts[j].x -= ux * push;
                shifts[j].y -= uy * push;
            }
        for (let i = 0; i < count; i++) {
            centers[i].x = Math.max(.01, Math.min(.99, centers[i].x + shifts[i].x));
            centers[i].y = Math.max(.01, Math.min(.99, centers[i].y + shifts[i].y));
        }
    }
    const data = new Float32Array(map.data);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const u = x / (w - 1), v = y / (h - 1);
            let delta = 0;
            for (const c of centers) {
                const d = Math.hypot(u - c.x, v - c.y) / c.r;
                if (d > 1.55)
                    continue;
                const bowl = d < 1 ? -((1 - d * d) ** 2) * depth * .4 : 0;
                const ridge = Math.exp(-(((d - 1.05) / .18) ** 2)) * rim * .35;
                delta += bowl + ridge;
            }
            const i = y * w + x;
            data[i] = clamp(data[i] + delta);
        }
    const metadata = { ...map.metadata };
    delete metadata.spherical;
    return { ...map, data, metadata };
}
