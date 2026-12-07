/** Preserve terrain geometry while exposing optional PBR inputs to the viewer. */
export function terrainOutputPreview(inputs, applyMaterialData) {
  const heightmap = inputs.heightmap;
  if (!heightmap?.data) throw new Error("Terrain Output requires Heightmap");
  // Albedo receives an already-textured terrain field. Keep geometry from Height.
  const source = inputs.albedo?.metadata?.materialLayers || inputs.albedo?.metadata?.sourceColorImage
    ? inputs.albedo : null;
  const terrain = source
    ? { ...heightmap, metadata: { ...heightmap.metadata, ...source.metadata } }
    : heightmap;
  const maps = {};
  for (const [port, key] of [["normal", "normalMap"], ["roughness", "roughnessMap"], ["bump", "bumpMap"]]) {
    const source = inputs[port];
    const image = source?.metadata?.[key];
    if (image && image.rgba?.length === image.width * image.height * 4) maps[port] = image;
  }
  if (!source && Object.keys(maps).length === 0) return heightmap;
  return { ...terrain, metadata: { ...terrain.metadata, terrainOutputPbr: maps } };
}
