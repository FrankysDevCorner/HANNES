import { materialWeights } from "../../shared/algorithms/materials/material-layers.js";
import { requireInput } from "../../shared/adapters/require-input.js";
const materialMetadataKeys = ["materialLayers", "materialWeightMaps", "sourceColorImage", "sourceColorProjection", "lowPolyCells"];
export function extractMaterialData(terrain, regenerate = false) {
  if (!terrain?.data || !Number.isInteger(terrain.width) || !Number.isInteger(terrain.height))
    throw new TypeError("material extract requires a heightmap");
  const metadata = terrain.metadata ?? {};
  if (!Array.isArray(metadata.materialLayers) || !metadata.materialLayers.length)
    throw new Error("material extract requires terrain with material layers");
  const layers = metadata.materialLayers;
  const size = terrain.data.length;
  let maps = metadata.materialWeightMaps;
  if (regenerate || !Array.isArray(maps) || maps.length !== layers.length || maps.some(map => map?.length !== size)) {
    maps = layers.map(() => new Uint8Array(size));
    for (let i = 0; i < size; i++) {
      const weights = materialWeights(terrain.data[i], layers);
      for (let k = 0; k < layers.length; k++) maps[k][i] = Math.round(weights[k] * 255);
    }
  }
  return {
    kind: "material",
    width: terrain.width,
    height: terrain.height,
    metadata: { ...Object.fromEntries(
      materialMetadataKeys
        .filter((key) => key !== "materialWeightMaps" && metadata[key] !== undefined)
        .map((key) => [key, structuredClone(metadata[key])]),
    ), materialWeightMaps: structuredClone(maps) },
  };
}
export const execute = (inputs) => extractMaterialData(requireInput(inputs, "heightmap"));
