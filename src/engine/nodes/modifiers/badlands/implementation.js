import { valueNoise } from '../../generators/noise/implementation.js';
export function badlands(terrain, { seed = 42, strength = .75, density = 12, depth = .22, layers = 9, weathering = .35 } = {}) {
    if (!terrain || !Number.isInteger(terrain.width) || !Number.isInteger(terrain.height) || terrain.width < 2 || terrain.height < 2 || !(terrain.data instanceof Float32Array) || terrain.data.length !== terrain.width * terrain.height)
        throw new TypeError('Badlands requires a valid heightmap');
    for (const [name, v, min, max, integer] of [['seed', seed, 0, 2147483647, true], ['strength', strength, 0, 1], ['density', density, 1, 80], ['depth', depth, 0, 1], ['layers', layers, 0, 40, true], ['weathering', weathering, 0, 1]])
        if (!Number.isFinite(v) || v < min || v > max || (integer && !Number.isInteger(v)))
            throw new RangeError(`invalid ${name}`);
    const { width, height, data } = terrain, out = new Float32Array(data);
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const i = y * width + x, h = data[i];
            if (!Number.isFinite(h))
                throw new RangeError('non-finite height');
            if (!strength || !depth)
                continue;
            const dx = (data[y * width + Math.min(width - 1, x + 1)] - data[y * width + Math.max(0, x - 1)]) * (width - 1) / 2;
            const dy = (data[Math.min(height - 1, y + 1) * width + x] - data[Math.max(0, y - 1) * width + x]) * (height - 1) / 2;
            const slope = Math.hypot(dx, dy), gate = slope / (1 + slope);
            const u = x / (width - 1), v = y / (height - 1), warp = valueNoise(u * 4, v * 4, seed);
            const a = valueNoise(u * density + warp * 2, v * density * .45, seed + 1);
            const channel = Math.pow(Math.max(0, 1 - 2 * Math.abs(a - .5)), 5);
            const bedding = layers ? (.5 + .5 * Math.cos(2 * Math.PI * (h * layers + .18 * warp))) : 0;
            const fine = valueNoise(u * density * 3, v * density * 3, seed + 2);
            const cut = strength * depth * gate * (.72 * channel + .18 * bedding + .1 * weathering * fine);
            out[i] = h >= 0 ? Math.max(0, h - cut) : h - cut;
        }
    return { ...terrain, data: out, metadata: { ...terrain.metadata, operation: 'badlands', seed } };
}
