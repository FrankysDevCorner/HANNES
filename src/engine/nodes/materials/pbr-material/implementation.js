/** Material is a typed bundle, not a disguised heightmap. */
export function execute(inputs) {
  const maps = {};
  for (const [port, metadataKey] of [["normal", "normalMap"], ["bump", "bumpMap"], ["roughness", "roughnessMap"]]) {
    const image = inputs[port]?.metadata?.[metadataKey];
    if (image && image.width > 0 && image.height > 0 && image.rgba?.length === image.width * image.height * 4)
      maps[port] = image;
  }
  const albedo = inputs.albedo?.metadata;
  return {
    kind: "pbr-material",
    ...(albedo?.materialLayers ? { materialLayers: albedo.materialLayers } : {}),
    ...(albedo?.materialLayers && albedo.materialWeightMaps ? {
      weightGrid: { width: inputs.albedo.width, height: inputs.albedo.height, maps: albedo.materialWeightMaps },
    } : {}),
    ...(albedo?.sourceColorImage ? { sourceColorImage: albedo.sourceColorImage } : {}),
    maps,
  };
}
