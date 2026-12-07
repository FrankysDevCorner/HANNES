import { requireInput } from "../../shared/adapters/require-input.js";
const materialMetadataKeys = ["materialLayers", "materialWeightMaps", "sourceColorImage", "sourceColorProjection", "lowPolyCells"];
export function applyMaterialData(terrain, material) {
  if (!terrain?.data || !Number.isInteger(terrain.width) || !Number.isInteger(terrain.height))
    throw new TypeError("material apply requires a heightmap");
  if (material?.kind !== "material" || !Array.isArray(material.metadata?.materialLayers))
    throw new TypeError("material apply requires material data");
  if (material.width !== terrain.width || material.height !== terrain.height)
    throw new Error("material data resolution must match terrain");
  const metadata = { ...terrain.metadata };
  for (const key of materialMetadataKeys) delete metadata[key];
  for (const [key, value] of Object.entries(material.metadata)) {
    if (materialMetadataKeys.includes(key)) metadata[key] = structuredClone(value);
  }
  return { ...terrain, metadata };
}
export const execute = (inputs) => applyMaterialData(requireInput(inputs, "heightmap"), requireInput(inputs, "material"));
