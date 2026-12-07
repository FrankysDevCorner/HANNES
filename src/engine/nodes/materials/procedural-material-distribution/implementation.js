import { materialStops, materialWeights } from "../../shared/algorithms/materials/material-layers.js";

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function checkField(field, terrain, name) {
  if (!field) return;
  if (
    field.width !== terrain.width ||
    field.height !== terrain.height ||
    field.data?.length !== terrain.data.length
  )
    throw new RangeError(`${name} dimensions must match terrain`);
}
/** Non-destructive procedural material masks. Optional inputs are scalar fields. */
export function distributeMaterials(
  terrain,
  { slope = null, river = null, noise = null } = {},
  parameters = {},
) {
  if (!terrain?.data || terrain.data.length !== terrain.width * terrain.height)
    throw new TypeError("invalid terrain");
  checkField(slope, terrain, "Slope");
  checkField(river, terrain, "River");
  checkField(noise, terrain, "Noise");
  const stops = materialStops(parameters);
  const layers = stops.map((stop) => ({
    ...stop,
    slopeBias: clamp(Number(stop.slopeBias ?? 0), -4, 4),
    riverBias: clamp(Number(stop.riverBias ?? 0), -4, 4),
    noiseBias: clamp(Number(stop.noiseBias ?? 0), -4, 4),
  }));
  const { width: w, height: h, data } = terrain;
  const maps = layers.map(() => new Uint8Array(data.length));
  const slopeScale = clamp(Number(parameters.slopeScale ?? 6), 0, 100);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const dx = (data[y * w + Math.min(w - 1, x + 1)] - data[y * w + Math.max(0, x - 1)]) * 0.5;
      const dy = (data[Math.min(h - 1, y + 1) * w + x] - data[Math.max(0, y - 1) * w + x]) * 0.5;
      const steepness = slope ? clamp(slope.data[idx]) : clamp(Math.hypot(dx, dy) * slopeScale);
      const wetness = river ? clamp(river.data[idx]) : 0;
      const variation = noise ? clamp(noise.data[idx]) * 2 - 1 : 0;
      const weights = materialWeights(data[idx], layers);
      let sum = 0;
      for (let k = 0; k < layers.length; k++) {
        const layer = layers[k];
        const factor = Math.exp(
          clamp(
            layer.slopeBias * steepness + layer.riverBias * wetness + layer.noiseBias * variation,
            -12,
            12,
          ),
        );
        weights[k] *= factor;
        sum += weights[k];
      }
      // A small baseline enables rules to introduce a material outside its elevation band.
      // Zero influence preserves the exact height-based blend.
      for (let k = 0; k < layers.length; k++) {
        const layer = layers[k];
        if (layer.slopeBias || layer.riverBias || layer.noiseBias) {
          const signal =
            layer.slopeBias * steepness + layer.riverBias * wetness + layer.noiseBias * variation;
          const boost = 0.035 * Math.max(0, Math.exp(clamp(signal, -8, 8)) - 1);
          weights[k] += boost;
          sum += boost;
        }
      }
      for (let k = 0; k < layers.length; k++)
        maps[k][idx] = Math.round(255 * (weights[k] / (sum || 1)));
    }
  return {
    ...terrain,
    metadata: { ...terrain.metadata, materialLayers: layers, materialWeightMaps: maps },
  };
}

import { requireInput } from "../../shared/adapters/require-input.js";
import { extractMaterialData } from "../material-extract/implementation.js";
export const execute = (inputs, params) => {
  const heightmap = distributeMaterials(requireInput(inputs, "heightmap"), inputs, params);
  return { heightmap, material: extractMaterialData(heightmap) };
};
