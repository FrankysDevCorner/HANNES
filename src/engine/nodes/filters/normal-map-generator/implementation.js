/** Build a tangent-space RGB normal map from any scalar field. Pure engine module. */
export function generateNormalMap(
  field,
  { strength = 2, invertX = false, invertY = false } = {},
) {
  if (
    !field ||
    !Number.isInteger(field.width) ||
    !Number.isInteger(field.height) ||
    field.width < 2 ||
    field.height < 2 ||
    field.data?.length !== field.width * field.height
  )
    throw new TypeError("Normal Map Generator requires a valid scalar field");
  if (
    !Number.isFinite(strength) ||
    strength < 0 ||
    strength > 100
  )
    throw new RangeError("Invalid normal map parameters");
  const { width: w, height: h, data } = field;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const sample = (x, y) => {
    const value = data[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
    return Number.isFinite(value) ? value : 0;
  };
  const scalar = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx =
        (sample(x + 1, y) - sample(x - 1, y)) * 0.5 * strength * (invertX ? -1 : 1);
      const dy =
        (sample(x, y + 1) - sample(x, y - 1)) * 0.5 * strength * (invertY ? -1 : 1);
      const inv = 1 / Math.hypot(dx, dy, 1),
        nx = -dx * inv,
        ny = -dy * inv,
        nz = inv;
      const i = (y * w + x) * 4;
      rgba[i] = Math.round((nx * 0.5 + 0.5) * 255);
      rgba[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      rgba[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      rgba[i + 3] = 255;
      scalar[y * w + x] = 1 - nz;
    }
  return {
    width: w,
    height: h,
    data: scalar,
    metadata: { normalMap: { width: w, height: h, rgba }, generator: "normal-map-generator" },
  };
}
