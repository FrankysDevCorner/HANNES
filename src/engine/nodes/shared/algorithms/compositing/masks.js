/** Grayscale spatial masks and masked terrain blending. Pure scalar-field operations. */
function valid(field, name) {
  if (
    !field ||
    !Number.isInteger(field.width) ||
    !Number.isInteger(field.height) ||
    field.width < 1 ||
    field.height < 1 ||
    !(field.data instanceof Float32Array) ||
    field.data.length !== field.width * field.height
  )
    throw new TypeError(`${name} must be a valid scalar field`);
}
const clamp = (x) => Math.min(1, Math.max(0, x));
export function radialMask({
  resolution = 256,
  centerX = 0.5,
  centerY = 0.5,
  radius = 0.3,
  softness = 0.15,
  invert = false,
} = {}) {
  if (!Number.isInteger(resolution) || resolution < 2 || resolution > 4096)
    throw new RangeError("resolution must be 2–4096");
  for (const [name, v] of Object.entries({ centerX, centerY, radius, softness }))
    if (!Number.isFinite(v)) throw new TypeError(`${name} must be finite`);
  if (radius <= 0 || softness < 0)
    throw new RangeError("radius must be positive and softness nonnegative");
  const data = new Float32Array(resolution * resolution);
  for (let y = 0; y < resolution; y++)
    for (let x = 0; x < resolution; x++) {
      const distance = Math.hypot(x / (resolution - 1) - centerX, y / (resolution - 1) - centerY);
      const t =
        softness === 0
          ? distance <= radius
            ? 1
            : 0
          : clamp((radius + softness - distance) / softness);
      const smooth = t * t * (3 - 2 * t);
      data[y * resolution + x] = invert ? 1 - smooth : smooth;
    }
  return {
    width: resolution,
    height: resolution,
    data,
    metadata: { operation: "radial-mask", centerX, centerY, radius, softness, invert },
  };
}
export function maskedBlend(a, b, mask, { strength = 1, invertMask = false } = {}) {
  for (const [field, name] of [
    [a, "terrain A"],
    [b, "terrain B"],
    [mask, "mask"],
  ])
    valid(field, name);
  if (
    a.width !== b.width ||
    a.height !== b.height ||
    a.width !== mask.width ||
    a.height !== mask.height
  )
    throw new RangeError("mask and terrains must have matching dimensions");
  if (!Number.isFinite(strength) || strength < 0 || strength > 1)
    throw new RangeError("strength must be between 0 and 1");
  const data = new Float32Array(a.data.length);
  for (let i = 0; i < data.length; i++) {
    const amount = clamp(invertMask ? 1 - mask.data[i] : mask.data[i]) * strength;
    data[i] = a.data[i] * (1 - amount) + b.data[i] * amount;
  }
  return {
    width: a.width,
    height: a.height,
    data,
    metadata: { operation: "masked-blend", strength, invertMask },
  };
}

/** Convert any scalar field (including noise) to a controllable mask. */
export function thresholdMask(
  field,
  { threshold = 0.5, softness = 0.1, contrast = 1, invert = false } = {},
) {
  valid(field, "source field");
  for (const [key, value] of Object.entries({ threshold, softness, contrast }))
    if (!Number.isFinite(value)) throw new TypeError(`${key} must be finite`);
  if (softness < 0 || contrast <= 0)
    throw new RangeError("softness must be nonnegative and contrast must be positive");
  const data = new Float32Array(field.data.length);
  for (let i = 0; i < data.length; i++) {
    const v = field.data[i];
    if (!Number.isFinite(v)) throw new TypeError("source field contains non-finite values");
    const t = softness === 0 ? (v >= threshold ? 1 : 0) : clamp((v - threshold) / softness + 0.5);
    const smooth = t * t * (3 - 2 * t);
    const shaped = clamp((smooth - 0.5) * contrast + 0.5);
    data[i] = invert ? 1 - shaped : shaped;
  }
  return {
    width: field.width,
    height: field.height,
    data,
    metadata: { operation: "threshold-mask", threshold, softness, contrast, invert },
  };
}

/** Mathematical composition of two masks without restricting their source type. */
export function combineMasks(
  a,
  b,
  { operation = "multiply", invertA = false, invertB = false } = {},
) {
  valid(a, "mask A");
  valid(b, "mask B");
  if (a.width !== b.width || a.height !== b.height)
    throw new RangeError("masks must have matching dimensions");
  if (!["multiply", "add", "subtract", "min", "max"].includes(operation))
    throw new RangeError("unsupported mask operation");
  const data = new Float32Array(a.data.length);
  for (let i = 0; i < data.length; i++) {
    if (!Number.isFinite(a.data[i]) || !Number.isFinite(b.data[i]))
      throw new TypeError("mask contains non-finite values");
    const x = clamp(invertA ? 1 - a.data[i] : a.data[i]);
    const y = clamp(invertB ? 1 - b.data[i] : b.data[i]);
    data[i] = clamp(
      operation === "multiply"
        ? x * y
        : operation === "add"
          ? x + y
          : operation === "subtract"
            ? x - y
            : operation === "min"
              ? Math.min(x, y)
              : Math.max(x, y),
    );
  }
  return {
    width: a.width,
    height: a.height,
    data,
    metadata: { operation: "combine-masks", mode: operation, invertA, invertB },
  };
}
