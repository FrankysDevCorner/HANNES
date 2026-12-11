import { requireInput } from '../../shared/adapters/require-input.js';
export function execute(inputs, params = {}) { const terrain = requireInput(inputs, 'heightmap'); const { width: w, height: h, data } = terrain; if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || data?.length !== w * h)
    throw new TypeError('Invalid terrain'); const integer = (v, d, min, max) => Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Math.round(Number(v)))) : d; const block = integer(params.blockSize, 8, 1, 256), levels = integer(params.levels, 12, 2, 128), out = new Float32Array(data.length); for (let y = 0; y < h; y += block)
    for (let x = 0; x < w; x += block) {
        const x1 = Math.min(w, x + block), y1 = Math.min(h, y + block);
        let sum = 0;
        for (let j = y; j < y1; j++)
            for (let i = x; i < x1; i++)
                sum += data[j * w + i];
        const value = Math.round(Math.max(0, Math.min(1, sum / ((x1 - x) * (y1 - y)))) * (levels - 1)) / (levels - 1);
        for (let j = y; j < y1; j++)
            out.fill(value, j * w + x, j * w + x1);
    } return { ...terrain, data: out, metadata: { ...terrain.metadata, voxelBlockSize: block } }; }
