import { requireInput } from '../../shared/adapters/require-input.js';
import { applyMaterialData } from '../material-apply/implementation.js';
import { clampFinite01 as clamp } from "../../../core/numeric.js";
export function execute(inputs, params = {}) {
    const terrain = requireInput(inputs, 'heightmap'), base = requireInput(inputs, 'base');
    const { width, height } = terrain, size = width * height;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || terrain.data?.length !== size)
        throw new TypeError('invalid terrain');
    const sources = [];
    function add(material, mask, weight) {
        if (material.kind !== 'material' || !material.metadata?.materialLayers?.length)
            throw new TypeError('Advanced Biome Designer requires distribution materials');
        if (material.width !== width || material.height !== height)
            throw new RangeError('biome material resolution must match terrain');
        const maps = material.metadata.materialWeightMaps;
        if (!Array.isArray(maps) || maps.length !== material.metadata.materialLayers.length || maps.some(m => m?.length !== size))
            throw new RangeError('biome requires matching material weight maps');
        if (mask && (mask.width !== width || mask.height !== height || mask.data?.length !== size))
            throw new RangeError('biome mask resolution must match terrain');
        sources.push({ material, mask, weight, maps });
    }
    add(base, null, 1);
    for (let j = 1; j <= 3; j++) {
        const m = inputs[`material${j}`], mask = inputs[`mask${j}`];
        if (m)
            add(m, mask, clamp(Number(params[`weight${j}`] ?? 1)));
        else if (mask)
            throw new Error(`Biome ${j} mask requires material`);
    }
    const mode = params.mode ?? 'Priority', transition = params.transition ?? 'Smooth', threshold = clamp(Number(params.threshold ?? .5));
    if (!['Priority', 'Normalized'].includes(mode) || !['Linear', 'Smooth', 'Hard'].includes(transition))
        throw new RangeError('unknown biome mode');
    const layers = sources.flatMap(s => structuredClone(s.material.metadata.materialLayers)), maps = layers.map(() => new Uint8Array(size)), factors = new Float64Array(sources.length);
    for (let i = 0; i < size; i++) {
        let sum = 0;
        for (let j = 1; j < sources.length; j++) {
            const s = sources[j];
            let t = s.mask ? clamp(Number(s.mask.data[i])) : 1;
            if (transition === 'Smooth')
                t = t * t * (3 - 2 * t);
            if (transition === 'Hard')
                t = t >= threshold ? 1 : 0;
            factors[j] = t * s.weight;
            sum += factors[j];
        }
        if (mode === 'Priority') {
            let remaining = 1;
            for (let j = sources.length - 1; j > 0; j--) {
                const t = factors[j];
                factors[j] = t * remaining;
                remaining *= 1 - t;
            }
            factors[0] = remaining;
        }
        else {
            factors[0] = Math.max(0, 1 - sum);
            const divisor = Math.max(1, sum);
            for (let j = 1; j < sources.length; j++)
                factors[j] /= divisor;
        }
        let k = 0;
        for (let j = 0; j < sources.length; j++)
            for (const map of sources[j].maps)
                maps[k++][i] = Math.round(clamp(Number(map[i]) / 255) * 255 * factors[j]);
    }
    const material = { kind: 'material', width, height, metadata: { materialLayers: layers, materialWeightMaps: maps } };
    return { heightmap: applyMaterialData(terrain, material), material };
}
