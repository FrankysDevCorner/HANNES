import { valueNoise } from '../noise/implementation.js';
import { definition } from './definition.js';
function params(parameters) { const p = Object.fromEntries(definition.parameters.map(d => [d.id, parameters[d.id] ?? d.default])); for (const d of definition.parameters)
    if (!Number.isFinite(p[d.id]) || p[d.id] < d.min || p[d.id] > d.max || (d.type === 'integer' && !Number.isInteger(p[d.id])))
        throw new RangeError(`invalid ${d.id}`); return p; }
export function execute(parameters = {}) {
    const { resolution: n, seed, seaLevel, depth, branches, width, height, meander } = params(parameters), data = new Float32Array(n * n);
    for (let y = 0; y < n; y++) {
        const v = y / (n - 1), centers = Array.from({ length: branches }, (_, j) => .5 + (branches === 1 ? 0 : j / (branches - 1) - .5) * .7 * v + (valueNoise(v * 5, j * 4, seed) - .5) * meander * .22);
        for (let x = 0; x < n; x++) {
            const u = x / (n - 1), noise = valueNoise(u * 9, v * 9, seed + 1);
            let d = Infinity;
            for (const c of centers)
                d = Math.min(d, Math.abs(u - c));
            const wall = 1 - Math.exp(-Math.pow(d / width, 4));
            data[y * n + x] = seaLevel - depth * (1 - wall) + height * wall * (.35 + .65 * noise);
        }
    }
    return { width: n, height: n, data, metadata: { operation: 'fjord', seed } };
}
