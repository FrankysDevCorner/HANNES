/** Deterministic, non-destructive mask stamps in normalized image coordinates. */
export function paintMask(heightmap, { strokes = [], background = 0, useInput = false, invert = false, tileSpace = null, hard = false } = {}) {
  if (!heightmap || !(heightmap.data instanceof Float32Array) ||
      !Number.isInteger(heightmap.width) || !Number.isInteger(heightmap.height) ||
      heightmap.data.length !== heightmap.width * heightmap.height)
    throw new TypeError("Mask Painter requires a valid input heightmap");
  if (!Array.isArray(strokes) || strokes.length > 20000) throw new RangeError("Invalid mask strokes");
  const { width, height } = heightmap;
  const base = Math.max(0, Math.min(1, Number(background) || 0));
  const data = useInput ? Float32Array.from(heightmap.data, v => Math.max(0, Math.min(1, v))) : new Float32Array(width * height).fill(base);
  for (const stroke of strokes) {
    const { x, y, radius, strength, mode = "paint" } = stroke ?? {};
    if (![x, y, radius, strength].every(Number.isFinite) || radius <= 0 || radius > 2 ||
        strength < 0 || strength > 1 || !["paint", "erase", "smooth"].includes(mode))
      throw new RangeError("Invalid mask stroke");
    const g = tileSpace?.gridSize ?? 1;
    const cx = (x * g - (tileSpace?.x ?? 0)) * (width - 1);
    const cy = (y * g - (tileSpace?.y ?? 0)) * (height - 1);
    const rx = radius * (tileSpace ? g * (width - 1) + 1 : width);
    const ry = radius * (tileSpace ? g * (height - 1) + 1 : height);
    const snapshot = mode === "smooth" ? new Float32Array(data) : null;
    for (let py = Math.max(0, Math.floor(cy - ry)); py <= Math.min(height - 1, Math.ceil(cy + ry)); py++)
      for (let px = Math.max(0, Math.floor(cx - rx)); px <= Math.min(width - 1, Math.ceil(cx + rx)); px++) {
        const dist = Math.hypot((px - cx) / rx, (py - cy) / ry);
        if (dist >= 1) continue;
        const falloff = hard ? 1 : (1 - dist) ** 2 * (3 - 2 * (1 - dist));
        const alpha = Math.min(1, strength * falloff);
        const i = py * width + px;
        let target = mode === "erase" ? 0 : 1;
        if (mode === "smooth") {
          let sum = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
            sum += snapshot[Math.max(0, Math.min(height - 1, py + dy)) * width + Math.max(0, Math.min(width - 1, px + dx))];
          target = sum / 9;
        }
        data[i] += (target - data[i]) * alpha;
      }
  }
  if (invert) for (let i = 0; i < data.length; i++) data[i] = 1 - data[i];
  return { ...heightmap, data, metadata: { ...heightmap.metadata, maskPainter: { strokes: strokes.length } } };
}
export function execute(inputs, params) {
  if (!inputs?.heightmap) throw new Error("Mask Painter requires Heightmap input");
  return paintMask(inputs.heightmap, params);
}
