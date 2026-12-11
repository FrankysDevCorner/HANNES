import { valueNoise } from '../noise/implementation.js';
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export function generateMesa({ resolution = 256, seed = 42, count = 3, height = .85, radius = .32, plateau = .48, steepness = .7, irregularity = .35 } = {}) {
    for (const [name, v, min, max, integer] of [['resolution', resolution, 2, 4096, true], ['seed', seed, 0, 2147483647, true], ['count', count, 1, 16, true], ['height', height, 0, 1], ['radius', radius, .02, 1], ['plateau', plateau, 0, .95], ['steepness', steepness, 0, 1], ['irregularity', irregularity, 0, 1]])
        if (!Number.isFinite(v) || v < min || v > max || (integer && !Number.isInteger(v)))
            throw new RangeError(`invalid ${name}`);
    const centers = Array.from({ length: count }, (_, i) => i === 0 ? [.5, .5, 1, 1] : [.12 + .76 * valueNoise(i * 7.13, 2, seed), .12 + .76 * valueNoise(i * 9.31, 7, seed + 1), .45 + .4 * valueNoise(i * 5.17, 3, seed + 2), .55 + .25 * valueNoise(i * 3.19, 4, seed + 3)]);
    const data = new Float32Array(resolution * resolution);
    for (let y = 0; y < resolution; y++)
        for (let x = 0; x < resolution; x++) {
            const u = x / (resolution - 1), v = y / (resolution - 1);
            let h = 0;
            for (const [cx, cy, weight, size] of centers) {
                const d = Math.hypot(u - cx, v - cy) / (radius * size);
                if (d > 1.6)
                    continue;
                const warp = 1 + irregularity * (.7 * (valueNoise(u * 9, v * 9, seed + 4) - .5) + .35 * (valueNoise(u * 25, v * 25, seed + 5) - .5));
                const r = d * warp;
                const t = smooth((r - plateau) / (1 - plateau));
                const cliff = 1 - smooth((r - plateau) / Math.max(.015, (1 - plateau) * (1 - .85 * steepness)));
                h = Math.max(h, height * weight * (.78 * cliff + .22 * (1 - t)));
            }
            data[y * resolution + x] = h;
        }
    return { width: resolution, height: resolution, data, metadata: { operation: 'mesa', seed } };
}
