/** Deterministic D8 drainage and channel carving. No depression filling or water dynamics. */
export function riverNetwork(
  field,
  { threshold = 0.55, depth = 0.04, width = 1, moistureRadius = 8, bankShape = 1 } = {},
) {
  const w = field?.width,
    h = field?.height,
    d = field?.data,
    n = w * h;
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 2 ||
    h < 2 ||
    !(d instanceof Float32Array) ||
    d.length !== n ||
    !d.every(Number.isFinite)
  )
    throw new TypeError("river network requires a finite scalar field");
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1)
    throw new RangeError("threshold must be 0–1");
  if (!Number.isFinite(depth) || depth < 0 || depth > 1) throw new RangeError("depth must be 0–1");
  if (!Number.isInteger(width) || width < 0 || width > 16)
    throw new RangeError("width must be 0–16");
  if (!Number.isInteger(moistureRadius) || moistureRadius < 0 || moistureRadius > 64)
    throw new RangeError("moistureRadius must be 0–64");
  if (!Number.isFinite(bankShape) || bankShape < 0.25 || bankShape > 4)
    throw new RangeError("bankShape must be 0.25–4");
  const down = new Int32Array(n).fill(-1),
    vx = new Float32Array(n),
    vy = new Float32Array(n);
  const neighbors = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
  ];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let best = 0;
      for (const [dx, dy] of neighbors) {
        const xx = x + dx,
          yy = y + dy;
        if (xx < 0 || xx >= w || yy < 0 || yy >= h) continue;
        const j = yy * w + xx,
          slope = (d[i] - d[j]) / Math.hypot(dx, dy);
        if (slope > best) {
          best = slope;
          down[i] = j;
          vx[i] = dx / Math.hypot(dx, dy);
          vy[i] = dy / Math.hypot(dx, dy);
        }
      }
    }
  const accumulation = new Float64Array(n).fill(1);
  // Strictly descending edges form a DAG. Sort high to low to accumulate upstream drainage.
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => d[b] - d[a] || a - b);
  for (const i of order) if (down[i] >= 0) accumulation[down[i]] += accumulation[i];
  let maximum = 0;
  for (const a of accumulation) maximum = Math.max(maximum, a);
  const area = new Float32Array(n),
    mask = new Float32Array(n),
    carve = new Float32Array(n);
  // Log scaling keeps tributaries visible without letting one outlet dominate the mask.
  const denom = Math.log1p(maximum);
  for (let i = 0; i < n; i++) {
    area[i] = denom ? Math.log1p(accumulation[i]) / denom : 0;
    mask[i] = down[i] >= 0 && area[i] >= threshold ? 1 : 0;
  }
  // Gaussian-like falloff around channel cells, maximum rather than sum to avoid overcarving junctions.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      for (let dy = -width; dy <= width; dy++)
        for (let dx = -width; dx <= width; dx++) {
          const xx = x + dx,
            yy = y + dy;
          if (xx < 0 || xx >= w || yy < 0 || yy >= h) continue;
          const falloff = width === 0 ? 1 : Math.exp((-3 * (dx * dx + dy * dy)) / (width * width));
          carve[yy * w + xx] = Math.max(carve[yy * w + xx], Math.pow(falloff, bankShape) * area[i]);
        }
    }
  // Moisture is a proximity field around actual channel cells, not a water simulation.
  // Radius 0 produces the binary river mask. Larger radii soften the banks.
  const moisture = new Float32Array(n);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      for (let dy = -moistureRadius; dy <= moistureRadius; dy++)
        for (let dx = -moistureRadius; dx <= moistureRadius; dx++) {
          const xx = x + dx,
            yy = y + dy;
          if (xx < 0 || xx >= w || yy < 0 || yy >= h) continue;
          const distance = Math.hypot(dx, dy);
          if (distance > moistureRadius) continue;
          const value =
            moistureRadius === 0
              ? 1
              : Math.exp((-3 * distance * distance) / (moistureRadius * moistureRadius));
          moisture[yy * w + xx] = Math.max(moisture[yy * w + xx], value);
        }
    }
  const terrain = new Float32Array(n);
  for (let i = 0; i < n; i++) terrain[i] = d[i] - depth * carve[i];
  const scalar = (data, kind) => ({
    width: w,
    height: h,
    data,
    metadata: { ...field.metadata, operation: "river-network", kind },
  });
  return {
    heightmap: scalar(terrain, "carved-terrain"),
    rivers: scalar(mask, "river-mask"),
    moisture: scalar(moisture, "river-moisture"),
    accumulation: scalar(area, "flow-accumulation"),
    flow: {
      width: w,
      height: h,
      x: vx,
      y: vy,
      metadata: {
        kind: "vector-field",
        operation: "river-network",
        units: "unit downhill direction",
      },
    },
  };
}
