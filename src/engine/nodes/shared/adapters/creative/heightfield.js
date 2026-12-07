export const clamp = (v) => Math.max(0, Math.min(1, v));
export const fract = (v) => v - Math.floor(v);
export const hash = (x, y, s = 0) => fract(Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453123);
/** Builds a heightmap by calling fn(x, y, u, v) per cell; non-finite results become 0. */
export function createHeightmap(w, h, fn, kind) {
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = fn(x, y, x / (w - 1), y / (h - 1));
      data[y * w + x] = Number.isFinite(v) ? v : 0;
    }
  return { width: w, height: h, data, metadata: { operation: kind } };
}
/** Validates the resolution parameter and builds a square heightmap. */
export function generator(p, fn, kind) {
  const n = p.resolution ?? 256;
  if (!Number.isInteger(n) || n < 2 || n > 4096) throw new RangeError("resolution must be 2..4096");
  return createHeightmap(n, n, fn, kind);
}
export function validate(a) {
  if (
    !a ||
    !Number.isInteger(a.width) ||
    !Number.isInteger(a.height) ||
    !(a.data instanceof Float32Array) ||
    a.data.length !== a.width * a.height
  )
    throw new TypeError("invalid heightmap");
  return a;
}
/** Throws when two heightmaps differ in size. */
export function assertSameDimensions(a, b) {
  validate(a);
  validate(b);
  if (a.width !== b.width || a.height !== b.height)
    throw new RangeError("heightmap dimensions must match");
}
/** Maps one heightmap cell by cell. */
export function unary(a, fn, kind) {
  validate(a);
  return createHeightmap(
    a.width,
    a.height,
    (x, y, u, v) => fn(a.data[y * a.width + x], x, y, u, v),
    kind,
  );
}
/** Maps two same-sized heightmaps cell by cell. */
export function binary(a, b, fn, kind) {
  assertSameDimensions(a, b);
  return createHeightmap(
    a.width,
    a.height,
    (x, y, u, v) => fn(a.data[y * a.width + x], b.data[y * a.width + x], x, y, u, v),
    kind,
  );
}
/** Bilinear sample with clamped coordinates. */
export function sample(a, x, y) {
  x = Math.max(0, Math.min(a.width - 1, x));
  y = Math.max(0, Math.min(a.height - 1, y));
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy;
  const jx = Math.min(a.width - 1, ix + 1),
    jy = Math.min(a.height - 1, iy + 1);
  return (
    (a.data[iy * a.width + ix] * (1 - fx) + a.data[iy * a.width + jx] * fx) * (1 - fy) +
    (a.data[jy * a.width + ix] * (1 - fx) + a.data[jy * a.width + jx] * fx) * fy
  );
}
/** Executor cap for random features; the UI limits are lower, Seamless Terrain scales counts up. */
