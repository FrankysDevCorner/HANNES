import { valueNoise } from '../noise/implementation.js';
import { definition } from "./definition.js";
function params(parameters) { const p = Object.fromEntries(definition.parameters.map(d => [d.id, parameters[d.id] ?? d.default])); for (const d of definition.parameters)
    if (!Number.isFinite(p[d.id]) || p[d.id] < d.min || p[d.id] > d.max || (d.type === 'integer' && !Number.isInteger(p[d.id])))
        throw new RangeError(`invalid ${d.id}`); return p; }
export function execute(parameters = {}) {
    const { resolution: n, seed, density, height, facets, sharpness, orientation } = params(parameters), data = new Float32Array(n * n);
    const angle = orientation * Math.PI / 180, sector = 2 * Math.PI / facets;
    for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
            const u = x / (n - 1) * density, v = y / (n - 1) * density, ix = Math.floor(u), iy = Math.floor(v);
            let z = 0;
            for (let j = -1; j <= 1; j++)
                for (let i = -1; i <= 1; i++) {
                    const cx = ix + i, cy = iy + j, dx = u - cx - .15 - .7 * valueNoise(cx, cy, seed), dy = v - cy - .15 - .7 * valueNoise(cx, cy, seed + 1);
                    const a = Math.atan2(dy, dx) - angle, local = a - sector * Math.round(a / sector), r = Math.hypot(dx, dy) * Math.cos(local) / Math.cos(sector / 2);
                    const radius = .45 + .55 * valueNoise(cx, cy, seed + 2), peak = height * (.35 + .65 * valueNoise(cx, cy, seed + 3));
                    z = Math.max(z, peak * Math.max(0, 1 - r / radius) ** (.65 + 2 * sharpness));
                }
            data[y * n + x] = z;
        }
    return { width: n, height: n, data, metadata: { operation: 'crystal-landscape', seed } };
}
