/** Convert normalized scalar heightmaps to opaque 8-bit grayscale PNG pixels. */
export function heightmapToRgba(map) {
  if (
    !map ||
    !Number.isInteger(map.width) ||
    !Number.isInteger(map.height) ||
    map.width < 1 ||
    map.height < 1 ||
    !map.data ||
    map.data.length !== map.width * map.height
  )
    throw new TypeError("Invalid heightmap");
  const pixels = new Uint8ClampedArray(map.data.length * 4);
  for (let i = 0; i < map.data.length; i++) {
    const value = map.data[i];
    const gray = Number.isFinite(value) ? Math.round(Math.max(0, Math.min(1, value)) * 255) : 0;
    const offset = i * 4;
    pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = gray;
    pixels[offset + 3] = 255;
  }
  return pixels;
}
export function exportFilename(nodeId, portId = "heightmap") {
  const safe = (s) =>
    String(s)
      .replace(/[^a-z0-9_-]+/gi, "-")
      .replace(/^-+|-+$/g, "") || "node";
  return `hannes-${safe(nodeId)}-${safe(portId)}.png`;
}
