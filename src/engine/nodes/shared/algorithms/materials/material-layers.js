/** Height-driven material colors. Heights are normalized and may be edited freely. */
import { surfacePercent } from "./material-uv.js";
import { materialLayerParameters } from '../../../../materials/layer-parameters.js';
export { DEFAULT_MATERIAL_LAYERS as MATERIAL_DEFAULTS } from '../../../../materials/layer-parameters.js';
export function materialStops(parameters = {}) {
  const source = materialLayerParameters(parameters);
  if (source.length < 1 || source.length > 64)
    throw new RangeError("Material layers must contain 1–64 entries.");
  return source
    .map((layer, i) => {
      if (!layer || typeof layer !== "object")
        throw new TypeError(`invalid material layer ${i + 1}`);
      const height = Number(layer.height);
      if (!Number.isFinite(height)) throw new TypeError(`invalid material height ${i + 1}`);
      const color = layer.color;
      if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color))
        throw new TypeError(`invalid material color ${i + 1}`);
      return {
        height: Math.max(0, Math.min(1, height)),
        color,
        texture:
          typeof layer.texture === "string" &&
          /^data:image\/(?:png|jpeg|webp);base64,/.test(layer.texture)
            ? layer.texture
            : null,
        name: typeof layer.name === "string" ? layer.name.slice(0, 64) : `Layer ${i + 1}`,
        slopeBias: Number.isFinite(Number(layer.slopeBias)) ? Number(layer.slopeBias) : 0,
        riverBias: Number.isFinite(Number(layer.riverBias)) ? Number(layer.riverBias) : 0,
        noiseBias: Number.isFinite(Number(layer.noiseBias)) ? Number(layer.noiseBias) : 0,
        textureScale:
          Number.isFinite(Number(layer.textureScale)) && Number(layer.textureScale) > 0
            ? Math.min(128, Math.max(0.05, Number(layer.textureScale)))
            : 1,
        textureVariation: surfacePercent(layer.textureVariation),
        macroVariation: surfacePercent(layer.macroVariation),
        textureRotation: Number.isFinite(Number(layer.textureRotation))
          ? Number(layer.textureRotation)
          : 0,
        normalMap:
          typeof layer.normalMap === "string" &&
          /^data:image\/(?:png|jpeg|webp);base64,/.test(layer.normalMap)
            ? layer.normalMap
            : null,
        roughnessMap: validImageUrl(layer.roughnessMap),
        metallicMap: validImageUrl(layer.metallicMap),
        bumpMap: validImageUrl(layer.bumpMap),
        aoMap: validImageUrl(layer.aoMap),
        pbrSetId: typeof layer.pbrSetId === "string" ? layer.pbrSetId : null,
        pbrSetName: typeof layer.pbrSetName === "string" ? layer.pbrSetName.slice(0, 64) : null,
        normalStrength: Number.isFinite(Number(layer.normalStrength))
          ? Math.min(2, Math.max(0, Number(layer.normalStrength)))
          : 1,
        roughness: Number.isFinite(Number(layer.roughness))
          ? Math.min(1, Math.max(0.04, Number(layer.roughness)))
          : 1,
        metallic: Math.max(0, Math.min(1, Number(layer.metallic) || 0)),
        index: i,
      };
    })
    .sort((a, b) => a.height - b.height || a.index - b.index);
}

function validImageUrl(value) {
  return typeof value === "string" && /^data:image\/(?:png|jpeg|webp);base64,/.test(value) ? value : null;
}
export function materialWeights(height, stops) {
  const h = Math.max(0, Math.min(1, Number.isFinite(height) ? height : 0));
  const weights = new Array(stops.length).fill(0);
  if (h <= stops[0].height) {
    weights[0] = 1;
    return weights;
  }
  const last = stops.length - 1;
  if (h >= stops[last].height) {
    weights[last] = 1;
    return weights;
  }
  for (let i = 0; i < last; i++) {
    if (h >= stops[i].height && h <= stops[i + 1].height) {
      const range = stops[i + 1].height - stops[i].height;
      const t = range > 0 ? (h - stops[i].height) / range : 1;
      weights[i] = 1 - t;
      weights[i + 1] = t;
      return weights;
    }
  }
  weights[last] = 1;
  return weights;
}
export function hexRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}
// Weights belong to one ordered set of layers. A new elevation stack
// derives its weights from height even when the previous layer count matches.
export function mergeSurfaceMetadata(base, surface) {
  const metadata = { ...base, ...surface };
  if (surface.materialLayers && !surface.materialWeightMaps) delete metadata.materialWeightMaps;
  return metadata;
}
export function applyHeightMaterials(heightmap, parameters = {}) {
  if (!heightmap || !heightmap.data || heightmap.data.length !== heightmap.width * heightmap.height)
    throw new TypeError("invalid terrain");
  const stops = materialStops(parameters);
  return { ...heightmap, metadata: mergeSurfaceMetadata(heightmap.metadata, { materialLayers: stops }) };
}

/** Mix PBR roughness from the exact same normalized layer weights as the color map. */
export function blendedRoughness(stops, weights) {
  if (!Array.isArray(stops) || !stops.length || !weights || weights.length !== stops.length)
    throw new TypeError("matching material layers and weights required");
  let total = 0,
    value = 0;
  for (let i = 0; i < stops.length; i++) {
    const w = Number.isFinite(weights[i]) ? Math.max(0, weights[i]) : 0;
    const r = Number(stops[i].roughness);
    value += w * (Number.isFinite(r) ? Math.min(1, Math.max(0.04, r)) : 1);
    total += w;
  }
  return total > 0 ? value / total : 1;
}

/** Decode a tangent-space RGB normal and mix by material weights.
 * Missing maps are neutral (0,0,1), so legacy materials retain their normals. */
export function blendedTangentNormal(stops, weights, sampleNormal = () => null) {
  if (!Array.isArray(stops) || !stops.length || !weights || weights.length !== stops.length)
    throw new TypeError("matching material layers and weights required");
  let x = 0,
    y = 0,
    z = 0,
    total = 0;
  for (let i = 0; i < stops.length; i++) {
    const w = Number.isFinite(weights[i]) ? Math.max(0, weights[i]) : 0;
    if (!w) continue;
    const rgb = stops[i].normalMap ? sampleNormal(stops[i]) : null;
    const strength = Math.min(2, Math.max(0, Number(stops[i].normalStrength ?? 1)));
    let nx = 0,
      ny = 0,
      nz = 1;
    if (rgb && rgb.length >= 3) {
      nx = (rgb[0] * 2 - 1) * strength;
      ny = (rgb[1] * 2 - 1) * strength;
      nz = Math.max(0, rgb[2] * 2 - 1);
      const length = Math.hypot(nx, ny, nz) || 1;
      nx /= length;
      ny /= length;
      nz /= length;
    }
    x += nx * w;
    y += ny * w;
    z += nz * w;
    total += w;
  }
  if (!total) return [0, 0, 1];
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}
