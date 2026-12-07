/** Adapt a PBR Material to the established renderer metadata contract. */
export function execute(inputs) {
  const heightmap = inputs.heightmap;
  if (!heightmap?.data) throw new Error("Terrain Output (Material) requires Heightmap");
  const material = inputs.material;
  if (!material) return heightmap;
  if (material.kind !== "pbr-material") throw new Error("Expected a PBR Material bundle");
  const metadata = { ...heightmap.metadata };
  if (material.materialLayers) metadata.materialLayers = material.materialLayers;
  if (material.sourceColorImage) metadata.sourceColorImage = material.sourceColorImage;
  metadata.terrainOutputPbr = { ...material.maps };
  return { ...heightmap, metadata };
}
