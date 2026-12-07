/** Terrain aspect: downslope direction as a normalized 0..1 angle field.
 * 0 = east, 0.25 = south, 0.5 = west, 0.75 = north (image coordinates).
 * Flat pixels are assigned 0, with a separate flatness mask.
 */
export function terrainAspect(field, { flatThreshold = 0.001 } = {}) {
  const w = field?.width,
    h = field?.height,
    d = field?.data;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 2 || h < 2 || d?.length !== w * h)
    throw new TypeError("Aspect requires a valid heightmap");
  if (!Number.isFinite(flatThreshold) || flatThreshold < 0 || flatThreshold > 1)
    throw new RangeError("Invalid flat threshold");
  const aspect = new Float32Array(w * h),
    flat = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const dx =
        (d[y * w + Math.min(w - 1, x + 1)] - d[y * w + Math.max(0, x - 1)]) /
        (x === 0 || x === w - 1 ? 1 : 2);
      const dy =
        (d[Math.min(h - 1, y + 1) * w + x] - d[Math.max(0, y - 1) * w + x]) /
        (y === 0 || y === h - 1 ? 1 : 2);
      const m = Math.hypot(dx, dy);
      flat[i] = m <= flatThreshold ? 1 : 0;
      if (m > flatThreshold) aspect[i] = (Math.atan2(-dy, -dx) / (Math.PI * 2) + 1) % 1;
    }
  const make = (data, operation) => ({
    width: w,
    height: h,
    data,
    metadata: { kind: "scalar-field", operation },
  });
  return { heightmap: make(aspect, "aspect"), flat: make(flat, "flatness") };
}
