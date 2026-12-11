import { valueNoise } from '../../generators/noise/implementation.js';
import { definition } from "./definition.js";
function params(parameters) { const p = Object.fromEntries(definition.parameters.map(d => [d.id, parameters[d.id] ?? d.default])); for (const d of definition.parameters)
    if (!Number.isFinite(p[d.id]) || p[d.id] < d.min || p[d.id] > d.max || (d.type === 'integer' && !Number.isInteger(p[d.id])))
        throw new RangeError(`invalid ${d.id}`); return p; }
export function execute(terrain, parameters = {}) {
    const { seed, twist, stretch, folding, distortion, frequency } = params(parameters), { width: w, height: h, data } = terrain ?? {};
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 2 || h < 2 || !(data instanceof Float32Array) || data.length !== w * h)
        throw new TypeError('Reality Warp requires a valid heightmap');
    if (!data.every(Number.isFinite))
        throw new RangeError('non-finite height');
    const out = new Float32Array(data.length), clamp = x => Math.max(0, Math.min(1, x));
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const u = x / (w - 1) - .5, v = y / (h - 1) - .5, r = Math.hypot(u, v), a = twist * 2 * Math.PI * Math.max(0, 1 - r * 1.4);
            let s = (u * Math.cos(a) - v * Math.sin(a)) * 2 ** stretch, t = (u * Math.sin(a) + v * Math.cos(a)) * 2 ** (-stretch);
            s += folding * .12 * Math.sin(t * frequency * 2 * Math.PI);
            t += folding * .12 * Math.sin(s * frequency * 2 * Math.PI);
            s += distortion * .4 * (valueNoise(u * frequency, v * frequency, seed) - .5);
            t += distortion * .4 * (valueNoise(u * frequency, v * frequency, seed + 1) - .5);
            const px = clamp(s + .5) * (w - 1), py = clamp(t + .5) * (h - 1), i = Math.floor(px), j = Math.floor(py), fx = px - i, fy = py - j, i2 = Math.min(i + 1, w - 1), j2 = Math.min(j + 1, h - 1);
            out[y * w + x] = (data[j * w + i] * (1 - fx) + data[j * w + i2] * fx) * (1 - fy) + (data[j2 * w + i] * (1 - fx) + data[j2 * w + i2] * fx) * fy;
        }
    return { ...terrain, data: out, metadata: { ...terrain.metadata, operation: 'reality-warp', seed } };
}
