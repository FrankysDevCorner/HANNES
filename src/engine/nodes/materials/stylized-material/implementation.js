import { styles } from "./presets.js";
import { requireInput } from '../../shared/adapters/require-input.js';
import { materialStops } from '../../shared/algorithms/materials/material-layers.js';
import { applyMaterialData } from '../material-apply/implementation.js';
const palettes = { Alpine: ['#367c91', '#83a953', '#938a76', '#f5f2df'], Desert: ['#8c5141', '#e3aa64', '#b87c55', '#ffe4b5'], Arctic: ['#285c83', '#9dcbd5', '#9baebd', '#f8fbff'], Fantasy: ['#356f91', '#8980c2', '#66578f', '#f4ddff'], Autumn: ['#755b36', '#c99142', '#89513e', '#f4dfb2'] };
const clamp = x => Math.max(0, Math.min(1, x));
const num = (v, d) => Number.isFinite(Number(v)) ? clamp(Number(v)) : d;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function execute(inputs, params = {}) {
    params = { ...(styles[params.style] ?? styles.Diorama), ...params };
    const terrain = requireInput(inputs, 'heightmap');
    const { width: w, height: h, data } = terrain;
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || data?.length !== w * h)
        throw new TypeError('Invalid terrain');
    let colors = params.palette === 'Custom' ? ['lowland', 'highland', 'rock', 'snow'].map((k, i) => params[k] ?? palettes.Alpine[i]) : (palettes[params.palette] ?? palettes.Alpine);
    if (params.style === 'Clay' && params.palette !== 'Custom')
        colors = colors.map(c => '#' + c.slice(1).match(/../g).map(v => Math.round(parseInt(v, 16) * .65 + 255 * .35).toString(16).padStart(2, '0')).join(''));
    const roughness = Math.max(.04, num(params.roughness, .78)), metallic = num(params.metallic, 0), snowLine = num(params.snowLine, .78), rockSlope = num(params.rockSlope, .56), variation = num(params.variation, .15), band = .005 + .18 * num(params.transition, .35);
    const layers = materialStops({ layers: colors.map((color, i) => ({ name: ['Lowland', 'Highland', 'Rock', 'Summit'][i], height: [0, .33, .66, 1][i], color, roughness, metallic })) });
    // Only use block shading if the incoming samples still match the voxel grid.
    const block = terrain.metadata?.voxelBlockSize;
    let voxel = Number.isInteger(block) && block > 1 && block <= 256;
    if (voxel)
        for (let y = 0; y < h && voxel; y++)
            for (let x = 0; x < w; x++) {
                if (data[y * w + x] !== data[Math.floor(y / block) * block * w + Math.floor(x / block) * block]) {
                    voxel = false;
                    break;
                }
            }
    const cells = Math.max(4, Math.min(64, Math.round(Number(params.cells) || 16)));
    const maps = layers.map(() => new Uint8Array(data.length));
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const i = y * w + x, v = data[i];
            if (!Number.isFinite(v))
                throw new TypeError('Non-finite terrain sample');
            const l = Math.max(0, x - 1), r = Math.min(w - 1, x + 1), t = Math.max(0, y - 1), b = Math.min(h - 1, y + 1);
            const dx = (data[y * w + r] - data[y * w + l]) * Math.max(1, w - 1) / Math.max(1, r - l), dy = (data[b * w + x] - data[t * w + x]) * Math.max(1, h - 1) / Math.max(1, b - t);
            let slope = Math.atan(Math.hypot(dx, dy)) / (Math.PI / 2);
            const u = x / Math.max(1, w - 1), z = y / Math.max(1, h - 1);
            let texture = Math.sin(u * 43 + z * 19) + Math.sin(z * 61 - u * 27);
            if (params.style === 'Painted')
                texture = .65 * Math.sin(u * 110 + z * 23 + 2 * Math.sin(z * 18)) + .35 * Math.sin(z * 83 - u * 17) + .7 * Math.sin(u * 19 + z * 27);
            if (params.style === 'Clay')
                texture = .5 * Math.sin(u * 23 + z * 17) + .5 * Math.sin(z * 31 - u * 13);
            let elevation = clamp(v + variation * (params.style === 'Painted' ? .22 : .08) * texture);
            if (params.style === 'Low Poly') {
                const gx = Math.min(cells - 1, Math.floor(u * cells)), gy = Math.min(cells - 1, Math.floor(z * cells));
                const tri = (u * cells - gx) + (z * cells - gy) > 1, offset = tri ? 2 / 3 : 1 / 3;
                const cx = Math.min(w - 1, Math.round((gx + offset) * (w - 1) / cells)), cy = Math.min(h - 1, Math.round((gy + offset) * (h - 1) / cells));
                elevation = clamp(data[cy * w + cx]);
                slope = clamp(Math.atan(Math.hypot((data[cy * w + Math.min(w - 1, cx + 1)] - data[cy * w + Math.max(0, cx - 1)]) * w / 2, (data[Math.min(h - 1, cy + 1) * w + cx] - data[Math.max(0, cy - 1) * w + cx]) * h / 2)) / (Math.PI / 2));
            }
            if (voxel) {
                elevation = clamp(v);
                slope = 0;
            }
            if (params.style === 'Toon') {
                const bands = Math.max(2, Math.min(12, Math.round(Number(params.bands) || 4)));
                elevation = Math.round(elevation * (bands - 1)) / (bands - 1);
                slope = Math.round(slope * (bands - 1)) / (bands - 1);
            }
            const high = smooth(.28 - band, .28 + band, elevation), rock = smooth(rockSlope - band, rockSlope + band, slope), snow = smooth(snowLine - band, snowLine + band, elevation);
            const weights = [(1 - high) * (1 - rock) * (1 - snow), high * (1 - rock) * (1 - snow), rock * (1 - snow), snow];
            let remaining = 255;
            for (let k = 0; k < 3; k++) {
                const q = Math.min(remaining, Math.round(weights[k] * 255));
                maps[k][i] = q;
                remaining -= q;
            }
            maps[3][i] = remaining;
        }
    const material = { kind: 'material', width: w, height: h, metadata: { materialLayers: layers, materialWeightMaps: maps, ...(params.style === 'Low Poly' && !voxel ? { lowPolyCells: cells } : {}) } };
    return { heightmap: applyMaterialData(terrain, material), material };
}
