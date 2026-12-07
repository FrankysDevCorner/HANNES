// Experimental height-only refinements. All methods preserve fixed samples outside seam bands.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => t * t * (3 - 2 * t);
export function refineSeams(data, tiles, n, s, bx, by, width) {
  const method = s.interpolation;
  if (!method || method === "Adaptive (legacy)") return;
  const L = n - 1,
    g = s.gridSize,
    W = width,
    period = W - 1,
    wrap = s.wrapOuterEdges;
  const source = (x, y) => {
    const tx = Math.min(g - 1, Math.floor(x / L)),
      ty = Math.min(g - 1, Math.floor(y / L));
    return tiles[ty * g + tx].data[(y - ty * L) * n + x - tx * L];
  };
  const pos = (x) => (wrap ? (x + period) % period : clamp(x, 0, period));
  const band = (p, b) => {
    const t = Math.min(g - 1, Math.floor(p / L)),
      q = p - t * L;
    return b[t] && q < b[t]
      ? [t * L, b[t]]
      : b[t + 1] && L - q < b[t + 1]
        ? [(t + 1) * L, b[t + 1]]
        : null;
  };
  const xs = Array.from({ length: W }, (_, i) => band(i, bx)),
    ys = Array.from({ length: W }, (_, i) => band(i, by));
  let lo = Infinity,
    hi = -Infinity;
  for (const tile of tiles)
    for (const v of tile.data) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  const size = wrap ? period : W;
  const sync = () => {
    if (wrap) {
      for (let i = 0; i < period; i++) {
        data[i * W + period] = data[i * W];
        data[period * W + i] = data[i];
      }
      data[W * W - 1] = data[0];
    }
  };
  if (method === "Hermite") {
    // Monotone cubic Hermite between band endpoints, with limited endpoint slopes.
    const pass = (vertical, bands) => {
      const prev = data.slice();
      for (let j = 0; j < size; j++)
        for (let i = 0; i < size; i++) {
          const b = bands[i];
          if (!b) continue;
          const [k, r] = b;
          if (!wrap && (k - r < 0 || k + r >= W)) continue;
          const at = (q) => prev[vertical ? j * W + pos(q) : pos(q) * W + j];
          const a = at(k - r),
            z = at(k + r),
            d = (z - a) / (2 * r);
          let m0 = at(k - r) - at(k - r - 1),
            m1 = at(k + r + 1) - at(k + r);
          if (!d) m0 = m1 = 0;
          else {
            m0 = clamp(m0 / d, 0, 3) * d;
            m1 = clamp(m1 / d, 0, 3) * d;
            const norm = Math.hypot(m0 / d, m1 / d);
            if (norm > 3) {
              m0 *= 3 / norm;
              m1 *= 3 / norm;
            }
          }
          const t = (i - k + r) / (2 * r),
            t2 = t * t,
            t3 = t2 * t;
          data[vertical ? j * W + i : i * W + j] = clamp(
            (2 * t3 - 3 * t2 + 1) * a +
              (t3 - 2 * t2 + t) * 2 * r * m0 +
              (-2 * t3 + 3 * t2) * z +
              (t3 - t2) * 2 * r * m1,
            lo,
            hi,
          );
        }
    };
    pass(true, xs);
    sync();
    pass(false, ys);
    sync();
    return;
  }
  const base = data.slice();
  if (method === "Poisson Blending") {
    // Screened Poisson Jacobi iterations: original gradients within tiles, blended gradients across seams.
    let a = base,
      b = data;
    const lambda = 0.12,
      neighbors = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
    for (let it = 0; it < 24; it++) {
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const i = y * W + x;
          if (!xs[x] && !ys[y]) {
            b[i] = base[i];
            continue;
          }
          let sum = 0;
          for (const [dx, dy] of neighbors) {
            const xx = pos(x + dx),
              yy = pos(y + dy),
              j = yy * W + xx;
            const same =
              Math.min(g - 1, Math.floor(x / L)) === Math.min(g - 1, Math.floor(xx / L)) &&
              Math.min(g - 1, Math.floor(y / L)) === Math.min(g - 1, Math.floor(yy / L));
            sum += a[j] + (same ? source(x, y) - source(xx, yy) : base[i] - base[j]);
          }
          b[i] = clamp((sum + lambda * base[i]) / (4 + lambda), lo, hi);
        }
      [a, b] = [b, a];
    }
    if (a !== data) data.set(a);
    sync();
    return;
  }
  // Undecimated multi-band decomposition: successive Gaussian-like blur scales;
  // low-frequency bands use a wider seam envelope than high-frequency details.
  let raw = Float32Array.from(base, (_, i) => source(i % W, Math.floor(i / W))),
    blended = base.slice();
  const blur = (a, r) => {
    const tmp = new Float32Array(a.length),
      out = new Float32Array(a.length);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        tmp[y * W + x] = (a[y * W + pos(x - r)] + 2 * a[y * W + x] + a[y * W + pos(x + r)]) / 4;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        out[y * W + x] =
          (tmp[pos(y - r) * W + x] + 2 * tmp[y * W + x] + tmp[pos(y + r) * W + x]) / 4;
    return out;
  };
  const envelope = (p, b, scale) =>
    b ? smooth(clamp(1 - Math.abs(p - b[0]) / Math.max(1, b[1] * scale), 0, 1)) : 0;
  const weight = (x, y, scale) =>
    1 - (1 - envelope(x, xs[x], scale)) * (1 - envelope(y, ys[y], scale));
  data.fill(0);
  for (let lev = 0; lev < 3; lev++) {
    const r = 2 ** lev,
      R = blur(raw, r),
      B = blur(blended, r);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = y * W + x,
          w = weight(x, y, (lev + 1) / 4);
        data[i] += (1 - w) * (raw[i] - R[i]) + w * (blended[i] - B[i]);
      }
    raw = R;
    blended = B;
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * W + x,
        w = weight(x, y, 1);
      data[i] =
        !xs[x] && !ys[y] ? base[i] : clamp(data[i] + (1 - w) * raw[i] + w * blended[i], lo, hi);
    }
  sync();
}
