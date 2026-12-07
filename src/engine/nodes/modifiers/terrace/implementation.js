/**
 * Terrace a scalar heightmap into stepped geological bands.
 * Pure operation: the source data is never mutated.
 */
export function terraceHeightmap(field, { steps = 8, strength = 1, softness = 0.15 } = {}) {
  if (
    !field ||
    !Number.isInteger(field.width) ||
    !Number.isInteger(field.height) ||
    field.width < 1 ||
    field.height < 1 ||
    !(field.data instanceof Float32Array) ||
    field.data.length !== field.width * field.height
  ) {
    throw new TypeError("terrace requires a valid heightmap");
  }
  if (!Number.isInteger(steps) || steps < 2 || steps > 128)
    throw new RangeError("steps must be an integer from 2 to 128");
  if (!Number.isFinite(strength) || strength < 0 || strength > 1)
    throw new RangeError("strength must be between 0 and 1");
  if (!Number.isFinite(softness) || softness < 0 || softness > 1)
    throw new RangeError("softness must be between 0 and 1");
  const data = new Float32Array(field.data.length);
  for (let i = 0; i < data.length; i++) {
    const original = field.data[i];
    // Keep the 0..1 contract for output, even for out-of-range source values.
    const h = Math.min(1, Math.max(0, original));
    const scaled = h * (steps - 1);
    const level = Math.min(steps - 2, Math.floor(scaled));
    const fraction = scaled - level;
    // A narrow smooth transition near the upper edge of each step.
    const edge = Math.max(1e-6, softness);
    const t =
      softness === 1 ? fraction : Math.max(0, Math.min(1, (fraction - (1 - softness)) / edge));
    const smooth = t * t * (3 - 2 * t);
    const terraced = h === 1 ? 1 : (level + smooth) / (steps - 1);
    data[i] = h + (terraced - h) * strength;
  }
  return {
    width: field.width,
    height: field.height,
    data,
    metadata: { ...field.metadata, operation: "terrace", steps, strength, softness },
  };
}
