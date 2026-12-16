import { resizeRaster } from "../../../resolution/node-resolution-policy.js";
/** Preserve terrain geometry while exposing optional PBR inputs to the viewer. */
export function terrainOutputPreview(inputs, applyMaterialData) {
  const heightmap = inputs.heightmap;
  if (!heightmap?.data) throw new Error("Terrain Output requires Heightmap");
  // Albedo receives an already-textured terrain field. Keep geometry from Height.
  const source = inputs.albedo?.metadata?.materialLayers || inputs.albedo?.metadata?.sourceColorImage
    ? inputs.albedo : null;
  // Texture images have their own grid. Only distribution weight maps are
  // attached to the terrain grid; do not copy source grid-layout metadata.
  let terrain = heightmap;
  if (source) {
    let sourceMetadata = source.metadata;
    if (source.width !== heightmap.width || source.height !== heightmap.height) {
      sourceMetadata = {...resizeRaster({kind:'material',width:source.width,height:source.height,metadata:source.metadata},heightmap.width,heightmap.height).metadata};
      for (const key of ['projection','spherical','operation']) delete sourceMetadata[key];
    }
    terrain = {...heightmap,metadata:{...heightmap.metadata,...sourceMetadata}};
  }
  const maps = {};
  for (const [port, key] of [["normal", "normalMap"], ["roughness", "roughnessMap"], ["bump", "bumpMap"]]) {
    const source = inputs[port];
    const image = source?.metadata?.[key];
    if (image && image.rgba?.length === image.width * image.height * 4) maps[port] = image;
  }
  if (!source && Object.keys(maps).length === 0) return heightmap;
  return { ...terrain, metadata: { ...terrain.metadata, terrainOutputPbr: maps } };
}
