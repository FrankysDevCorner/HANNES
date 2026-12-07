/** Parameter-defined three-point path carved into an existing heightfield. */
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (t) => t * t * (3 - 2 * t);
export function pathCarver(
  terrain,
  {
    startX = 0.1,
    startY = 0.25,
    midX = 0.5,
    midY = 0.6,
    endX = 0.9,
    endY = 0.3,
    width = 0.035,
    depth = 0.12,
    flatten = 0.65,
    shoulder = 0.65,
  } = {},
) {
  if (
    !terrain ||
    !Number.isInteger(terrain.width) ||
    !Number.isInteger(terrain.height) ||
    terrain.width < 2 ||
    terrain.height < 2 ||
    !(terrain.data instanceof Float32Array) ||
    terrain.data.length !== terrain.width * terrain.height
  )
    throw new TypeError("Path Carver requires a valid heightmap");
  for (const [k, v] of Object.entries({
    startX,
    startY,
    midX,
    midY,
    endX,
    endY,
    width,
    depth,
    flatten,
    shoulder,
  }))
    if (!Number.isFinite(v) || v < 0 || v > 1) throw new RangeError(k + " must be 0..1");
  if (width <= 0) throw new RangeError("Path width must be positive");
  const { width: w, height: h } = terrain,
    aspect = w / h,
    points = [];
  // Quadratic Bezier; fixed subdivisions make behavior deterministic and bounded.
  for (let j = 0; j <= 128; j++) {
    const t = j / 128,
      s = 1 - t;
    points.push([
      s * s * startX + 2 * s * t * midX + t * t * endX,
      s * s * startY + 2 * s * t * midY + t * t * endY,
    ]);
  }
  const distance = (x, y, ax, ay, bx, by) => {
    const dx = (bx - ax) * aspect,
      dy = by - ay;
    const l = dx * dx + dy * dy;
    const t = l ? clamp(((x - ax) * aspect * dx + (y - ay) * dy) / l) : 0;
    return Math.hypot((x - ax) * aspect - t * dx, y - ay - t * dy);
  };
  const result = new Float32Array(terrain.data),
    mask = new Float32Array(result.length);
  // Path center height sampled from source at nearest sampled curve point.
  const heights = points.map(
    ([x, y]) => terrain.data[Math.round(y * (h - 1)) * w + Math.round(x * (w - 1))],
  );
  for (let iy = 0; iy < h; iy++)
    for (let ix = 0; ix < w; ix++) {
      const x = ix / (w - 1),
        y = iy / (h - 1),
        i = iy * w + ix;
      let d = Infinity,
        nearest = 0;
      for (let j = 1; j < points.length; j++) {
        const q = distance(x, y, ...points[j - 1], ...points[j]);
        if (q < d) {
          d = q;
          nearest = j;
        }
      }
      const core = width,
        outer = width * (1 + shoulder * 3);
      if (d >= outer) continue;
      const weight = d <= core ? 1 : 1 - smooth((d - core) / (outer - core));
      mask[i] = weight;
      const target = heights[nearest] - depth;
      // A flat corridor transitions smoothly into unmodified terrain at shoulders.
      const carved = terrain.data[i] * (1 - flatten) + target * flatten;
      result[i] = clamp(terrain.data[i] * (1 - weight) + carved * weight);
    }
  const field = (data, kind) => ({
    width: w,
    height: h,
    data,
    metadata: { ...terrain.metadata, operation: "path-carver", kind },
  });
  return { heightmap: field(result, "path-terrain"), path: field(mask, "path-mask") };
}
