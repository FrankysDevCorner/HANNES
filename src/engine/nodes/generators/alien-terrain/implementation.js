import { valueNoise } from '../noise/implementation.js';
import { definition } from "./definition.js";
function params(parameters) { const p = Object.fromEntries(definition.parameters.map(d => [d.id, parameters[d.id] ?? d.default])); for (const d of definition.parameters)
    if (!Number.isFinite(p[d.id]) || p[d.id] < d.min || p[d.id] > d.max || (d.type === 'integer' && !Number.isInteger(p[d.id])))
        throw new RangeError(`invalid ${d.id}`); return p; }
export function execute(parameters = {}) {
    const { resolution: n, seed, scale, symmetry, rings, distortion, chaos } = params(parameters), data = new Float32Array(n * n);
    for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
            const u = (x / (n - 1) - .5) * 2 * scale, v = (y / (n - 1) - .5) * 2 * scale, r = Math.hypot(u, v), a = Math.atan2(v, u);
            const phase = r * rings + distortion * (.7 * Math.cos(a * symmetry) * Math.min(r, 1) + 2 * (valueNoise(u * 3, v * 3, seed) - .5));
            const ridge = (.5 + .5 * Math.cos(phase * 2 * Math.PI)) ** 3;
            data[y * n + x] = ridge * (1 - chaos) + chaos * valueNoise(u * 13, v * 13, seed + 1);
        }
    return { width: n, height: n, data, metadata: { operation: 'alien-terrain', seed } };
}
