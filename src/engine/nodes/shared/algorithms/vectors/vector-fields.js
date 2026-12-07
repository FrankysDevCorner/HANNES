/** HANNES vector-field primitives. Two Float32 channels, row-major. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function dimensions(field) {
  if (
    !field ||
    !Number.isInteger(field.width) ||
    !Number.isInteger(field.height) ||
    field.width < 2 ||
    field.height < 2 ||
    field.data?.length !== field.width * field.height
  )
    throw new TypeError("expected a valid scalar field");
  return [field.width, field.height];
}
function vectorDimensions(field) {
  if (
    !field ||
    !Number.isInteger(field.width) ||
    !Number.isInteger(field.height) ||
    field.width < 2 ||
    field.height < 2 ||
    field.x?.length !== field.width * field.height ||
    field.y?.length !== field.width * field.height
  )
    throw new TypeError("expected a valid vector field");
  return [field.width, field.height];
}
export function directionalField({ resolution = 256, angle = 0, strength = 1 } = {}) {
  if (!Number.isInteger(resolution) || resolution < 2 || resolution > 4096)
    throw new RangeError("invalid resolution");
  if (!Number.isFinite(angle) || !Number.isFinite(strength))
    throw new RangeError("invalid direction");
  const n = resolution * resolution,
    x = new Float32Array(n),
    y = new Float32Array(n);
  x.fill(Math.cos((angle * Math.PI) / 180) * strength);
  y.fill(Math.sin((angle * Math.PI) / 180) * strength);
  return { width: resolution, height: resolution, x, y, metadata: { kind: "vector-field" } };
}
export function gradientField(field, { strength = 1 } = {}) {
  const [w, h] = dimensions(field),
    x = new Float32Array(w * h),
    y = new Float32Array(w * h),
    d = field.data;
  if (!Number.isFinite(strength)) throw new RangeError("invalid strength");
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const p = j * w + i;
      x[p] =
        (d[j * w + Math.min(w - 1, i + 1)] - d[j * w + Math.max(0, i - 1)]) *
        (i === 0 || i === w - 1 ? 1 : 0.5) *
        strength;
      y[p] =
        (d[Math.min(h - 1, j + 1) * w + i] - d[Math.max(0, j - 1) * w + i]) *
        (j === 0 || j === h - 1 ? 1 : 0.5) *
        strength;
    }
  return { width: w, height: h, x, y, metadata: { kind: "vector-field" } };
}
export function curlField(field, { strength = 1 } = {}) {
  const gradient = gradientField(field, { strength });
  for (let i = 0; i < gradient.x.length; i++) {
    const gx = gradient.x[i];
    gradient.x[i] = -gradient.y[i];
    gradient.y[i] = gx;
  }
  return gradient;
}
function bilinear(data, w, h, x, y) {
  x = clamp(x, 0, w - 1);
  y = clamp(y, 0, h - 1);
  const x0 = Math.floor(x),
    y0 = Math.floor(y),
    x1 = Math.min(w - 1, x0 + 1),
    y1 = Math.min(h - 1, y0 + 1),
    fx = x - x0,
    fy = y - y0;
  return (
    (data[y0 * w + x0] * (1 - fx) + data[y0 * w + x1] * fx) * (1 - fy) +
    (data[y1 * w + x0] * (1 - fx) + data[y1 * w + x1] * fx) * fy
  );
}
export function vectorWarp(field, vectors, { strength = 20 } = {}) {
  const [w, h] = dimensions(field),
    [vw, vh] = vectorDimensions(vectors);
  if (!Number.isFinite(strength)) throw new RangeError("invalid warp strength");
  const data = new Float32Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = (i * (vw - 1)) / (w - 1),
        v = (j * (vh - 1)) / (h - 1);
      const dx = bilinear(vectors.x, vw, vh, u, v),
        dy = bilinear(vectors.y, vw, vh, u, v);
      data[j * w + i] = bilinear(field.data, w, h, i + dx * strength, j + dy * strength);
    }
  return {
    width: w,
    height: h,
    data,
    metadata: { kind: "scalar-field", operation: "vector-warp" },
  };
}
export function vectorMagnitude(vectors, { scale = 1 } = {}) {
  const [w, h] = vectorDimensions(vectors);
  if (!Number.isFinite(scale)) throw new RangeError("invalid scale");
  const data = new Float32Array(w * h);
  for (let i = 0; i < data.length; i++) data[i] = Math.hypot(vectors.x[i], vectors.y[i]) * scale;
  return {
    width: w,
    height: h,
    data,
    metadata: { kind: "scalar-field", operation: "vector-magnitude" },
  };
}

/** Explicit vector-to-scalar conversion. Values are not clamped: downstream
 * normalization/remapping is the caller's choice. Angles are in degrees. */
export function vectorToHeightmap(
  vectors,
  { component = "magnitude", scale = 1, offset = 0 } = {},
) {
  const [w, h] = vectorDimensions(vectors);
  if (!["magnitude", "x", "y", "angle", "divergence", "curl"].includes(component))
    throw new RangeError("unknown vector component");
  if (!Number.isFinite(scale) || !Number.isFinite(offset))
    throw new RangeError("invalid conversion scale or offset");
  const data = new Float32Array(w * h),
    vx = vectors.x,
    vy = vectors.y;
  const derivative = (arr, i, j, axis) => {
    if (axis === "x")
      return (
        (arr[j * w + Math.min(w - 1, i + 1)] - arr[j * w + Math.max(0, i - 1)]) /
        (i === 0 || i === w - 1 ? 1 : 2)
      );
    return (
      (arr[Math.min(h - 1, j + 1) * w + i] - arr[Math.max(0, j - 1) * w + i]) /
      (j === 0 || j === h - 1 ? 1 : 2)
    );
  };
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      let v;
      switch (component) {
        case "magnitude":
          v = Math.hypot(vx[k], vy[k]);
          break;
        case "x":
          v = vx[k];
          break;
        case "y":
          v = vy[k];
          break;
        case "angle":
          v = (Math.atan2(vy[k], vx[k]) * 180) / Math.PI;
          break;
        case "divergence":
          v = derivative(vx, i, j, "x") + derivative(vy, i, j, "y");
          break;
        case "curl":
          v = derivative(vy, i, j, "x") - derivative(vx, i, j, "y");
          break;
      }
      data[k] = v * scale + offset;
    }
  return {
    width: w,
    height: h,
    data,
    metadata: { kind: "scalar-field", operation: "vector-magnitude", component },
  };
}
