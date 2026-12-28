import { resizeRaster } from "../../../resolution/node-resolution-policy.js";
import { mergeSurfaceMetadata } from "../algorithms/materials/material-layers.js";

// Regrid only the distribution, never independently sized PBR images.
// Use the same rule for direct Albedo and PBR Material connections.
export function outputSurface(heightmap, source) {
  let metadata = source.metadata;
  if (source.width !== heightmap.width || source.height !== heightmap.height) {
    const field = {kind:'material',width:source.width,height:source.height,metadata};
    metadata = {...resizeRaster(field,heightmap.width,heightmap.height).metadata};
    for (const key of ['projection','spherical','operation']) delete metadata[key];
  }
  return mergeSurfaceMetadata(heightmap.metadata,metadata);
}

/** Preserve terrain geometry while exposing optional PBR inputs to the viewer. */
export function terrainOutputPreview(inputs, applyMaterialData) {
  const heightmap = inputs.heightmap;
  if (!heightmap?.data) throw new Error("Terrain Output requires Heightmap");
  // Albedo receives an already-textured terrain field. Keep geometry from Height.
  const source = inputs.albedo?.metadata?.materialLayers || inputs.albedo?.metadata?.sourceColorImage
    ? inputs.albedo : null;
  const terrain = source ? {...heightmap,metadata:outputSurface(heightmap,source)} : heightmap;
  const maps = {};
  for (const [port, key] of [["normal", "normalMap"], ["roughness", "roughnessMap"], ["bump", "bumpMap"]]) {
    const source = inputs[port];
    const image = source?.metadata?.[key];
    if (image && image.rgba?.length === image.width * image.height * 4) maps[port] = image;
  }
  if (!source && Object.keys(maps).length === 0) return heightmap;
  return { ...terrain, metadata: { ...terrain.metadata, terrainOutputPbr: maps } };
}
