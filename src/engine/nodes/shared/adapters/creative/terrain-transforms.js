import { clamp, createHeightmap, validate } from "./heightfield.js";
import { slope } from "./filters.js";

export function distance(a, p) {
  validate(a);
  const w = a.width,
    h = a.height,
    dist = new Float32Array(w * h).fill(1e8),
    cut = p.threshold ?? 0.5;
  for (let i = 0; i < dist.length; i++) if (a.data[i] >= cut) dist[i] = 0;
  const diag = 1.41421356;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x) dist[i] = Math.min(dist[i], dist[i - 1] + 1);
      if (y) dist[i] = Math.min(dist[i], dist[i - w] + 1);
      if (x && y) dist[i] = Math.min(dist[i], dist[i - w - 1] + diag);
      if (x < w - 1 && y) dist[i] = Math.min(dist[i], dist[i - w + 1] + diag);
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (x < w - 1) dist[i] = Math.min(dist[i], dist[i + 1] + 1);
      if (y < h - 1) dist[i] = Math.min(dist[i], dist[i + w] + 1);
      if (x < w - 1 && y < h - 1) dist[i] = Math.min(dist[i], dist[i + w + 1] + diag);
      if (x && y < h - 1) dist[i] = Math.min(dist[i], dist[i + w - 1] + diag);
    }
  const scale = Math.max(1, p.maxDistance ?? Math.min(w, h) / 4);
  return createHeightmap(w, h, (x, y) => clamp(dist[y * w + x] / scale), "distance-transform");
}
/** Redistribute a scalar field by its cumulative height histogram. Unlike Normalize,
 * this changes the relative amount of terrain occupying each elevation band. */
export function histogramEqualize(a, p) {
  validate(a);
  const strength = Number(p.strength ?? 1);
  if (!Number.isFinite(strength) || strength < 0 || strength > 1)
    throw new RangeError("strength must be in [0, 1]");
  const bins = 256,
    counts = new Uint32Array(bins);
  let min = Infinity,
    max = -Infinity;
  for (const value of a.data) {
    if (!Number.isFinite(value)) throw new RangeError("field must contain finite values");
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  if (max === min || strength === 0)
    return {
      width: a.width,
      height: a.height,
      data: Float32Array.from(a.data),
      metadata: { ...a.metadata, operation: "histogram-equalize", strength },
    };
  const toBin = (value) =>
    Math.min(bins - 1, Math.max(0, Math.floor(((value - min) / (max - min)) * bins)));
  for (const value of a.data) counts[toBin(value)]++;
  const cdf = new Float64Array(bins);
  let running = 0,
    first = 0;
  for (let i = 0; i < bins; i++) {
    running += counts[i];
    cdf[i] = running;
    if (!first && counts[i]) first = running;
  }
  const denom = a.data.length - first;
  const data = Float32Array.from(a.data, (value) => {
    const equalized = denom === 0 ? value : Math.max(0, (cdf[toBin(value)] - first) / denom);
    return value * (1 - strength) + equalized * strength;
  });
  return {
    width: a.width,
    height: a.height,
    data,
    metadata: { ...a.metadata, operation: "histogram-equalize", strength },
  };
}
export function river(a, p) {
  validate(a);
  const { threshold = 0.3, depth = 0.2 } = p;
  const sl = slope(a, { strength: 12 });
  return createHeightmap(
    a.width,
    a.height,
    (x, y) => {
      const i = y * a.width + x;
      return clamp(a.data[i] - depth * clamp((threshold - sl.data[i]) * 4));
    },
    "river-carving",
  );
}

/** Signed local curvature: ridges positive, valleys negative; 0.5 is flat. */
