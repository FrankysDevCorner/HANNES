/** Downsample a heightmap to an RGBA preview without mutating its data. */
export function previewPixels(heightmap, size = 96) {
  if (
    !heightmap ||
    !Number.isInteger(heightmap.width) ||
    !Number.isInteger(heightmap.height) ||
    heightmap.width < 1 ||
    heightmap.height < 1 ||
    !heightmap.data ||
    heightmap.data.length !== heightmap.width * heightmap.height ||
    !Number.isInteger(size) ||
    size < 1 ||
    size > 512
  ) {
    throw new TypeError("invalid heightmap or preview size");
  }
  const pixels = new Uint8ClampedArray(size * size * 4);
  const normal = heightmap.metadata?.normalMap?.rgba;
  const isNormal = normal?.length === heightmap.width * heightmap.height * 4;
  const image = heightmap.metadata?.mapPreview ?? (heightmap.metadata?.layerMap?.type === "hypsometric" ? heightmap.metadata?.sourceColorImage : null);
  const isLayerMap = Boolean(image && image.data?.length === image.width * image.height * 4);
  for (let y = 0; y < size; y++) {
    const sy = Math.min(heightmap.height - 1, Math.floor(((y + 0.5) * heightmap.height) / size));
    for (let x = 0; x < size; x++) {
      const sx = Math.min(heightmap.width - 1, Math.floor(((x + 0.5) * heightmap.width) / size));
      if (isNormal) {
        const source = (sy * heightmap.width + sx) * 4;
        pixels.set(normal.subarray(source, source + 4), (y * size + x) * 4);
        continue;
      }
      if (isLayerMap) {
        const ix = Math.min(image.width - 1, Math.floor(((x + 0.5) * image.width) / size));
        const iy = Math.min(image.height - 1, Math.floor(((y + 0.5) * image.height) / size));
        const source = (iy * image.width + ix) * 4;
        pixels.set(image.data.subarray(source, source + 4), (y * size + x) * 4);
        continue;
      }
      const value = heightmap.data[sy * heightmap.width + sx];
      const gray = Math.round(Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * 255);
      const i = (y * size + x) * 4;
      pixels[i] = gray;
      pixels[i + 1] = gray;
      pixels[i + 2] = gray;
      pixels[i + 3] = 255;
    }
  }
  return pixels;
}
