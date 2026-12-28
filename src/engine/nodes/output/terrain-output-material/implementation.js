import { outputSurface } from "../../shared/adapters/terrain-output-preview.js";
/** Adapt a PBR Material to the established renderer metadata contract. */
export function execute(inputs) {
  const heightmap = inputs.heightmap;
  if (!heightmap?.data) throw new Error("Terrain Output (Material) requires Heightmap");
  const material = inputs.material;
  if (!material) return heightmap;
  if (material.kind !== "pbr-material") throw new Error("Expected a PBR Material bundle");
  const surface = {};
  if (material.materialLayers) surface.materialLayers = material.materialLayers;
  if (material.weightGrid) surface.materialWeightMaps = material.weightGrid.maps;
  if (material.sourceColorImage) surface.sourceColorImage = material.sourceColorImage;
  const {width,height} = material.weightGrid ?? heightmap;
  const metadata = outputSurface(heightmap,{width,height,metadata:surface});
  metadata.terrainOutputPbr = { ...material.maps };
  return { ...heightmap, metadata };
}
