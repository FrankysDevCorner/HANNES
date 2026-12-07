/** Stage 58.3: resolve baked PBR rasters from Terrain Output metadata. */
export function pbrExportImage(source, channel) {
  const image = channel === 'albedo' ? source?.metadata?.sourceColorImage : source?.metadata?.terrainOutputPbr?.[channel];
  if (!image) return null;
  const pixels = image.rgba ?? image.data;
  if (!Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width < 1 || image.height < 1 || pixels?.length !== image.width * image.height * 4)
    throw new Error(`Invalid PBR ${channel} image`);
  return { width: image.width, height: image.height, rgba: pixels };
}
export function resizePbrExportImage(image, width, height) {
  if (image.width === width && image.height === height) return image.rgba;
  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const sx = Math.min(image.width - 1, Math.floor((x + .5) * image.width / width));
    const sy = Math.min(image.height - 1, Math.floor((y + .5) * image.height / height));
    const i = (sy * image.width + sx) * 4, j = (y * width + x) * 4;
    out.set(image.rgba.subarray(i, i + 4), j);
  }
  return out;
}
