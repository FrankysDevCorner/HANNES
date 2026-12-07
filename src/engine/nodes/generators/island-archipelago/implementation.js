/** Seeded island/archipelago scalar-field generator; no external dependencies. */
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
function rand(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function noise(x, y, seed) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = smooth(x - ix),
    fy = smooth(y - iy);
  const hash = (a, b) => {
    let h = Math.imul((a + seed) | 0, 374761393) ^ Math.imul(b | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const a = hash(ix, iy) * (1 - fx) + hash(ix + 1, iy) * fx,
    b = hash(ix, iy + 1) * (1 - fx) + hash(ix + 1, iy + 1) * fx;
  return a * (1 - fy) + b * fy;
}
export function islandArchipelago({
  resolution = 256,
  seed = 42,
  count = 5,
  coverage = 0.5,
  coastRoughness = 0.35,
  relief = 0.6,
  seaLevel = 0.42,
} = {}) {
  if (!Number.isInteger(resolution) || resolution < 2 || resolution > 4096)
    throw new RangeError("resolution must be 2..4096");
  if (!Number.isInteger(seed) || seed < 0 || !Number.isInteger(count) || count < 1 || count > 32)
    throw new RangeError("seed/count invalid");
  for (const [k, v] of Object.entries({ coverage, coastRoughness, relief, seaLevel }))
    if (!Number.isFinite(v) || v < 0 || v > 1) throw new RangeError(k + " must be 0..1");
  const rng = rand(seed);
  const islands = [];
  const radius = (0.13 + 0.32 * coverage) / Math.sqrt(Math.max(1, count) / 2);
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 0.32;
    islands.push({
      x: 0.5 + Math.cos(a) * r,
      y: 0.5 + Math.sin(a) * r,
      rx: radius * (0.7 + 0.6 * rng()),
      ry: radius * (0.7 + 0.6 * rng()),
      phase: rng() * 100,
    });
  }
  const data = new Float32Array(resolution * resolution),
    land = new Float32Array(data.length),
    coast = new Float32Array(data.length);
  for (let y = 0; y < resolution; y++)
    for (let x = 0; x < resolution; x++) {
      const u = x / (resolution - 1),
        v = y / (resolution - 1),
        i = y * resolution + x;
      let shape = 0;
      for (const island of islands) {
        const dx = (u - island.x) / island.rx,
          dy = (v - island.y) / island.ry;
        const angle = Math.atan2(dy, dx),
          dist = Math.hypot(dx, dy);
        const warped =
          dist +
          coastRoughness *
            (0.16 * Math.sin(angle * 5 + island.phase) +
              0.09 * Math.sin(angle * 9 - island.phase) +
              0.16 * (noise(u * 13 + island.phase, v * 13, seed) - 0.5));
        shape = Math.max(shape, clamp((1.16 - warped) / 0.65));
      }
      const detail =
        (noise(u * 9, v * 9, seed + 41) - 0.5) * 0.32 +
        (noise(u * 25, v * 25, seed + 79) - 0.5) * 0.1;
      const elevation = clamp(shape * (0.7 + relief * detail) + shape * shape * relief * 0.25);
      data[i] = elevation;
      land[i] = elevation >= seaLevel ? 1 : 0;
      const d = Math.abs(elevation - seaLevel),
        width = 0.045;
      coast[i] = clamp(1 - d / width) * (shape > 0 ? 1 : 0);
    }
  const field = (values, kind) => ({
    width: resolution,
    height: resolution,
    data: values,
    metadata: { operation: "island-archipelago", kind, seed, count, seaLevel },
  });
  return {
    heightmap: field(data, "terrain"),
    land: field(land, "land-mask"),
    coast: field(coast, "coast-mask"),
  };
}
