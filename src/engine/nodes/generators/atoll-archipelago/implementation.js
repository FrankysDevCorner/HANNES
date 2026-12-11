import { valueNoise } from '../noise/implementation.js';
import { definition } from './definition.js';
function params(parameters) { const p = Object.fromEntries(definition.parameters.map(d => [d.id, parameters[d.id] ?? d.default])); for (const d of definition.parameters)
    if (!Number.isFinite(p[d.id]) || p[d.id] < d.min || p[d.id] > d.max || (d.type === 'integer' && !Number.isInteger(p[d.id])))
        throw new RangeError(`invalid ${d.id}`); return p; }
export function execute(parameters = {}) {
    const { resolution: n, seed, seaLevel, count, size, height, distribution, irregularity, atoll } = params(parameters), data = new Float32Array(n * n);
    const islands = Array.from({ length: count }, (_, j) => ({ x: .5 + (valueNoise(j * 3, 17, seed) - .5) * distribution, y: .5 + (valueNoise(j * 3, 37, seed) - .5) * distribution, r: size * (.65 + .7 * valueNoise(j * 3, 57, seed)) }));
    for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
            const u = x / (n - 1), v = y / (n - 1), noise = valueNoise(u * 16, v * 16, seed + 1);
            let z = -.22;
            for (const a of islands) {
                const d = Math.hypot(u - a.x, v - a.y) / a.r * (1 + irregularity * (noise - .5));
                if (d > 1.5)
                    continue;
                const cone = Math.max(-.22, height * (1 - d));
                const ring = height * .45 * Math.exp(-((d - .72) ** 2) / .035) - .10;
                z = Math.max(z, cone * (1 - atoll) + ring * atoll);
            }
            data[y * n + x] = seaLevel + z;
        }
    return { width: n, height: n, data, metadata: { operation: 'atoll-archipelago', seed } };
}
