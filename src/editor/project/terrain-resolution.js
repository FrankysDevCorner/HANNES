import { readSetting } from "../../shared/storage-migration.js";
/** Project authoring resolution with a legacy device fallback. Only new nodes/templates and explicit resets
 * consume it; the engine, saved graphs, imports and cache identities stay deterministic. */
import { getOperation } from '../../engine/nodes/registry.js';
import { DEFAULT_MATERIAL_LAYERS } from '../../engine/materials/layer-parameters.js';

export const TERRAIN_RESOLUTION_KEY = 'hannes-default-terrain-resolution-v1';
export const DEFAULT_TERRAIN_RESOLUTION = 256;
// 2048 is the largest common setting for standalone scripts and 2x2 Composer tiles.
export const TERRAIN_RESOLUTIONS = Object.freeze([128, 256, 512, 1024, 2048]);
export function normalizeTerrainResolution(value) {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return TERRAIN_RESOLUTIONS.includes(n) ? n : DEFAULT_TERRAIN_RESOLUTION;
}
let sessionResolution = DEFAULT_TERRAIN_RESOLUTION;
let sessionOnly = false;
let projectResolution;
export function setProjectResolution(value) {
  projectResolution = normalizeTerrainResolution(value);
}
export function readTerrainResolution(storage) {
  if (!storage && projectResolution) return projectResolution;
  return legacyResolution(storage);
}
export function legacyResolution(storage) {
  if (!storage && sessionOnly) return sessionResolution;
  try { return normalizeTerrainResolution(readSetting(storage ?? globalThis.localStorage, TERRAIN_RESOLUTION_KEY)); }
  catch { return sessionResolution; }
}
export function writeTerrainResolution(value, storage) {
  const n = normalizeTerrainResolution(value);
  sessionResolution = n;
  try { (storage ?? globalThis.localStorage).setItem(TERRAIN_RESOLUTION_KEY, String(n)); if (!storage) sessionOnly = false; }
  catch { if (!storage) sessionOnly = true; }
  return n;
}

/** Return an authoring default, not an engine fallback for an existing graph. */
export function authoringParameterDefault(type, spec, parameters = {}, resolution = readTerrainResolution()) {
  const size = normalizeTerrainResolution(resolution);
  if (type !== 'group' && spec.id === 'resolution' && spec.type === 'integer') return size;
  if (type === 'terrain-composer' && spec.id === 'tileResolution') {
    // Existing larger grids must remain valid when the user explicitly resets a tile size.
    return Math.min(size, 4096 / Number(parameters.gridSize ?? '2'));
  }
  if (type === 'world' && spec.id === 'worldResolution') {
    // World Studio has a minimum 256px world and 32px tiles.
    return String(Math.max(size, 256, 32 * Number(parameters.worldGrid ?? '8')));
  }
  return spec.default;
}
export function authoringParameters(type, resolution = readTerrainResolution()) {
  const def = getOperation(type);
  const base = Object.fromEntries(def.parameters.map(p => [p.id, p.default]));
  const result = Object.fromEntries(def.parameters.map(p => [p.id, authoringParameterDefault(type, p, base, resolution)]));
  if (type === 'biome-designer') {
    const positions = [[.25,.25],[.75,.25],[.25,.75],[.75,.75]];
    result.biomes = DEFAULT_MATERIAL_LAYERS.map((layer, i) => ({
      ...layer, temp: [.85,.65,.4,.15][i], moist: [.2,.7,.35,.3][i],
      region: {source:'manual',x:positions[i][0],y:positions[i][1],size:.26,softness:.2},
      distribution:{mode:'mask'}
    }));
  }
  if (type === 'script-heightmap') Object.assign(result, {scriptInputMode:'custom', scriptResolution:normalizeTerrainResolution(resolution), scriptInputs:[]});
  return result;
}
/** Materialize complete parameters for saveable graphs, preserving authored recipe values.
 * Script templates with legacy input ports keep their original input mode. */
export function templateNodeParameters(type, parameters = {}, resolution = DEFAULT_TERRAIN_RESOLUTION) {
  if (type === 'group') return structuredClone(parameters);
  const specs = getOperation(type).parameters;
  const result = {...Object.fromEntries(specs.map(p => [p.id, p.default])), ...structuredClone(parameters)};
  for (const spec of specs) {
    if ((spec.id === 'resolution' && spec.type === 'integer') ||
        (type === 'terrain-composer' && spec.id === 'tileResolution') ||
        (type === 'world' && spec.id === 'worldResolution')) {
      result[spec.id] = authoringParameterDefault(type, spec, parameters, resolution);
    }
  }
  if (type === 'script-heightmap') result.scriptResolution = normalizeTerrainResolution(resolution);
  return result;
}
