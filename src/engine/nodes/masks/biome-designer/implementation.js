import { materialWeights } from "../../shared/algorithms/materials/material-layers.js";
/** Pure, instance-local biome classification; reuses the existing material metadata pipeline. */
export const BIOME_DEFAULTS = [
    { name: "Lowlands", height: .15, temp: .75, moist: .7, color: "#7ca65a", region: { source: "manual", x: .25, y: .65, size: .32, softness: .2 } },
    { name: "Highlands", height: .5, temp: .5, moist: .5, color: "#8e9670", region: { source: "manual", x: .68, y: .58, size: .34, softness: .2 } },
    { name: "Alpine", height: .85, temp: .2, moist: .3, color: "#e3e9ed", region: { source: "manual", x: .5, y: .2, size: .27, softness: .2 } }
];
export const MAX_BIOMES = 8;
const clamp01 = value => Math.max(0, Math.min(1, value));
// Continuous, deterministic angular distortion: no random state, no seams.
function naturalRadius(angle, roughness, seed) {
    const wave = .52 * Math.sin(3 * angle + seed * 1.7) + .3 * Math.sin(7 * angle - seed * 2.3) + .18 * Math.sin(13 * angle + seed * .9);
    return Math.max(.35, 1 + roughness * .72 * wave);
}
export function biomeConfig(p = {}) {
    const source = Array.isArray(p.biomes) ? p.biomes : BIOME_DEFAULTS.map((d, i) => ({
        name: p[`biome${i + 1}Name`] ?? d.name, height: p[`biome${i + 1}Height`] ?? d.height,
        temp: p[`biome${i + 1}Temp`] ?? d.temp, moist: p[`biome${i + 1}Moist`] ?? d.moist, color: d.color, region: d.region
    }));
    if (source.length < 1 || source.length > MAX_BIOMES)
        throw new RangeError("Biome count must be 1–8");
    return source.map((b, i) => {
        const result = { name: String(b.name ?? `Biome ${i + 1}`).slice(0, 64), color: b.color ?? "#809080", texture: b.texture ?? null, textureScale: Number(b.textureScale ?? 1) };
        if (!/^#[0-9a-f]{6}$/i.test(result.color))
            throw new TypeError(`Invalid biome color ${i + 1}`);
        for (const key of ["height", "temp", "moist"]) {
            const n = Number(b[key]);
            if (!Number.isFinite(n) || n < 0 || n > 1)
                throw new RangeError(`Invalid biome ${key} ${i + 1}`);
            result[key] = n;
        }
        if (result.texture !== null && (typeof result.texture !== "string" || !/^data:image\/(?:png|jpeg|webp);base64,/.test(result.texture)))
            throw new TypeError(`Invalid biome texture ${i + 1}`);
        if (!Number.isFinite(result.textureScale) || result.textureScale < .05 || result.textureScale > 128)
            throw new RangeError(`Invalid biome texture scale ${i + 1}`);
        const region = b.region ?? BIOME_DEFAULTS[i]?.region ?? { source: "manual", x: .5, y: .5, size: .3, softness: .2 };
        if (!["manual", "mask"].includes(region.source))
            throw new RangeError("Invalid region source");
        result.region = { source: region.source };
        result.region.shape = region.shape ?? "natural";
        if (!["natural", "circular"].includes(result.region.shape))
            throw new RangeError("Invalid region shape");
        result.region.irregularity = Number(region.irregularity ?? .65);
        if (!Number.isFinite(result.region.irregularity) || result.region.irregularity < 0 || result.region.irregularity > 1)
            throw new RangeError("Invalid region irregularity");
        for (const [key, fallback] of [["x", .5], ["y", .5], ["size", .3], ["softness", .2]]) {
            const v = Number(region[key] ?? fallback);
            if (!Number.isFinite(v) || v < 0 || v > 1)
                throw new RangeError(`Invalid region ${key}`);
            result.region[key] = v;
        }
        const d = b.distribution ?? { mode: "mask" };
        if (!["mask", "height", "slope", "everywhere"].includes(d.mode))
            throw new RangeError("Invalid biome distribution");
        result.distribution = { mode: d.mode, min: Number(d.min ?? 0), max: Number(d.max ?? 1), transition: Number(d.transition ?? .1) };
        const { min, max, transition } = result.distribution;
        if (![min, max, transition].every(v => Number.isFinite(v) && v >= 0 && v <= 1) || min > max)
            throw new RangeError("Invalid distribution range");
        return result;
    });
}
export function execute(inputs, p = {}) {
    const h = inputs.heightmap;
    if (!h || !Number.isInteger(h.width) || !Number.isInteger(h.height) || !h.data || h.data.length !== h.width * h.height)
        throw new TypeError("Biome Designer requires a heightmap");
    for (const key of ["temperature", "moisture", "regionMask", ...Array.from({ length: MAX_BIOMES }, (_, i) => `mask${i + 1}`)]) {
        const f = inputs[key];
        if (f && (f.width !== h.width || f.height !== h.height || f.data?.length !== h.data.length))
            throw new RangeError(`${key} resolution must match heightmap`);
    }
    const biomes = biomeConfig(p), softness = Number(p.softness ?? .12);
    if (p.backgroundColor !== undefined && !/^#[0-9a-f]{6}$/i.test(p.backgroundColor))
        throw new TypeError("Invalid base surface color");
    if (p.backgroundTexture != null && (typeof p.backgroundTexture !== "string" || !/^data:image\/(?:png|jpeg|webp);base64,/.test(p.backgroundTexture)))
        throw new TypeError("Invalid base surface texture");
    if (!Number.isFinite(Number(p.backgroundTextureScale ?? 1)) || Number(p.backgroundTextureScale ?? 1) < .05 || Number(p.backgroundTextureScale ?? 1) > 128)
        throw new RangeError("Invalid base surface texture scale");
    if (!Number.isFinite(softness) || softness <= 0 || softness > 1)
        throw new RangeError("Transition softness must be between 0 and 1");
    const n = h.data.length, masks = biomes.map(() => new Float32Array(n));
    const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
    function slope(i) {
        const x = i % h.width, y = Math.floor(i / h.width), l = Math.max(0, x - 1), r = Math.min(h.width - 1, x + 1), t = Math.max(0, y - 1), b = Math.min(h.height - 1, y + 1);
        const dx = (h.data[y * h.width + r] - h.data[y * h.width + l]) * Math.max(1, h.width - 1) / Math.max(1, r - l);
        const dy = (h.data[b * h.width + x] - h.data[t * h.width + x]) * Math.max(1, h.height - 1) / Math.max(1, b - t);
        return Math.atan(Math.hypot(dx, dy)) * 2 / Math.PI;
    }
    function coverageAt(j, i) {
        const d = biomes[j].distribution;
        if (d.mode === "mask")
            return inputs[`mask${j + 1}`]?.data[i] ?? 0;
        if (d.mode === "everywhere")
            return 1;
        const v = d.mode === "height" ? h.data[i] : slope(i);
        if (!d.transition)
            return Number(v >= d.min && v <= d.max);
        return (d.min === 0 ? 1 : smooth((v - d.min + d.transition) / d.transition)) * (d.max === 1 ? 1 : smooth((d.max + d.transition - v) / d.transition));
    }
    // KISS: every connected mask directly defines its biome. No hidden elevation,
    // climate or circular placement. Later biomes win overlapping pixels.
    for (let i = 0; i < n; i++) {
        let remaining = 1;
        for (let j = biomes.length - 1; j >= 0; j--) {
            const raw = coverageAt(j, i);
            const coverage = clamp01(Number(raw));
            const weight = coverage * remaining;
            masks[j][i] = weight;
            remaining *= 1 - coverage;
        }
    }
    const field = (data, kind) => ({ width: h.width, height: h.height, data, metadata: { operation: kind } });
    // The viewer consumes byte-scale weights; reserve an explicit background layer
    // for uncovered terrain instead of leaving black zero-weight pixels.
    const sourceLayers = h.metadata?.materialLayers;
    const hasSourceLayers = Array.isArray(sourceLayers) && sourceLayers.length > 0;
    const sourceMaps = h.metadata?.materialWeightMaps;
    if (hasSourceLayers && sourceMaps !== undefined && (!Array.isArray(sourceMaps) || sourceMaps.length !== sourceLayers.length ||
        sourceMaps.some(map => !map || map.length !== n)))
        throw new RangeError("Incoming material weight maps must match layers and terrain resolution");
    // Keep all incoming PBR properties (textures, normals, roughness) intact.
    // Height Material Layers can use implicit elevation weights, whereas other
    // material nodes provide explicit byte-scale weight maps.
    const baseLayers = hasSourceLayers ? structuredClone(sourceLayers) : [
        { name: "Base Surface", color: p.backgroundColor ?? "#53614b", texture: p.backgroundTexture ?? null, textureScale: Number(p.backgroundTextureScale ?? 1) }
    ];
    const baseMaps = baseLayers.map(() => new Float32Array(n));
    const biomeMaps = biomes.map(() => new Float32Array(n));
    for (let i = 0; i < n; i++) {
        let biomeTotal = 0;
        for (let j = 0; j < biomes.length; j++)
            biomeTotal += masks[j][i];
        const uncovered = Math.max(0, 1 - Math.min(1, biomeTotal));
        if (hasSourceLayers) {
            const sourceWeights = sourceMaps
                ? sourceMaps.map(map => Math.max(0, Number(map[i]) || 0))
                : materialWeights(h.data[i], sourceLayers);
            const sum = sourceWeights.reduce((a, b) => a + b, 0);
            // Normalize source coverage so biome masks never introduce dark gaps.
            if (sum > 0) {
                for (let j = 0; j < baseLayers.length; j++)
                    baseMaps[j][i] = Math.round(255 * uncovered * sourceWeights[j] / sum);
            }
            else {
                baseMaps[0][i] = Math.round(255 * uncovered);
            }
        }
        else
            baseMaps[0][i] = Math.round(255 * uncovered);
        for (let j = 0; j < biomes.length; j++)
            biomeMaps[j][i] = Math.round(255 * masks[j][i]);
    }
    const layers = [...baseLayers, ...biomes.map((b, i) => ({ name: b.name, color: b.color, height: b.height, index: i + 1, texture: b.texture, textureScale: b.textureScale }))];
    const terrain = { ...h, metadata: { ...h.metadata, materialLayers: layers, materialWeightMaps: [...baseMaps, ...biomeMaps], operation: "biome-colored-terrain" } };
    const result = { terrain };
    for (let i = 0; i < MAX_BIOMES; i++)
        result[`biome${i + 1}`] = field(masks[i] ? Float32Array.from(biomeMaps[i], v => v / 255) : new Float32Array(n), `biome-mask-${i + 1}`);
    return result;
}
