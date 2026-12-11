import { valueNoise } from '../../generators/noise/implementation.js';
import { definition } from './definition.js';
function params(parameters) { const p = Object.fromEntries(definition.parameters.map(d => [d.id, parameters[d.id] ?? d.default])); for (const d of definition.parameters)
    if (!Number.isFinite(p[d.id]) || p[d.id] < d.min || p[d.id] > d.max || (d.type === 'integer' && !Number.isInteger(p[d.id])))
        throw new RangeError(`invalid ${d.id}`); return p; }
export function execute(terrain, parameters = {}) {
    const { seed, seaLevel, strength, cliff, irregularity, beach } = params(parameters), { width: w, height: h, data } = terrain ?? {};
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 2 || h < 2 || !(data instanceof Float32Array) || data.length !== w * h)
        throw new TypeError('Coastal Erosion requires a valid heightmap');
    const out = new Float32Array(data.length);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const i = y * w + x, z = data[i];
            if (!Number.isFinite(z))
                throw new RangeError('non-finite height');
            const local = seaLevel + beach * irregularity * (valueNoise(x / (w - 1) * 12, y / (h - 1) * 12, seed) - .5), d = z - local;
            const t = Math.max(0, Math.min(1, d / beach));
            const cut = d > 0 && d < beach ? d * (1 - t) ** (1 + 3 * (1 - cliff)) : 0;
            out[i] = z - strength * cut;
        }
    return { ...terrain, data: out, metadata: { ...terrain.metadata, operation: 'coastal-erosion', seed } };
}
