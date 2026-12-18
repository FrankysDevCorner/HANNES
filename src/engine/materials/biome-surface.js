// Fields shared by the biome editor, evaluation and existing material pipeline.
import { surfacePercent } from "../nodes/shared/algorithms/materials/material-uv.js";
export const biomeVariationKeys = ["textureVariation","macroVariation"];
export const biomeImageKeys = ['texture', 'normalMap', 'roughnessMap', 'bumpMap', 'aoMap', 'metallicMap'];
const assetFields = biomeImageKeys.flatMap(key => [key, key+'Name', key+'AssetId', key+'PbrAssetId']);
export const biomeSurfaceAssetFields = [...assetFields, 'pbrSetId', 'pbrSetName'];
export const biomeBackgroundKey = key => 'background' + key[0].toUpperCase() + key.slice(1);
export function readBackgroundSurface(params = {}) {
    const layer = { color: params.backgroundColor ?? '#53614b', texture: params.backgroundTexture ?? null,
        textureScale: Number(params.backgroundTextureScale ?? 1) };
    for (const key of biomeVariationKeys) {
        const value = params[biomeBackgroundKey(key)];
        if (value !== undefined) layer[key] = surfacePercent(value);
    }
    for (const key of biomeSurfaceAssetFields) {
        const value = params[biomeBackgroundKey(key)];
        if (value !== undefined) layer[key] = value;
    }
    return layer;
}
export function writeBackgroundSurface(params, layer) {
    params.backgroundColor = layer.color;
    params.backgroundTextureScale = layer.textureScale;
    for (const key of biomeVariationKeys) {
        if (layer[key] !== undefined) params[biomeBackgroundKey(key)] = surfacePercent(layer[key]);
        else delete params[biomeBackgroundKey(key)];
    }
    for (const key of biomeSurfaceAssetFields) {
        const name = biomeBackgroundKey(key);
        if (layer[key] !== undefined) params[name] = layer[key];
        else delete params[name];
    }
}
export function biomeSurfaceMaps(layer, label) {
    const result = {};
    for (const key of biomeImageKeys) {
        const value = layer[key] ?? null;
        if (value !== null && (typeof value !== 'string' || !/^data:image\/(?:png|jpeg|webp);base64,/.test(value)))
            throw new TypeError(`Invalid ${label} ${key}`);
        if (value !== null || key === 'texture') result[key] = value;
    }
    return result;
}
// Selecting another surface replaces the complete previous assignment, including
// provenance. Keep biome distribution, color and UV scale unchanged.
export function replaceBiomeSurface(layer, fields = {}) {
    for (const key of biomeSurfaceAssetFields) delete layer[key];
    layer.texture = null;
    Object.assign(layer, fields);
}
