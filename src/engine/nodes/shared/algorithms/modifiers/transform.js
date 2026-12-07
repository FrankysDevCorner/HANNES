/**
 * HANNES Core Engine — heightmap transformations.
 * All operations are pure: inputs are never modified.
 */

function assertHeightmap(heightmap) {
  if (
    !heightmap ||
    !Number.isInteger(heightmap.width) ||
    !Number.isInteger(heightmap.height) ||
    heightmap.width < 1 ||
    heightmap.height < 1 ||
    !(heightmap.data instanceof Float32Array) ||
    heightmap.data.length !== heightmap.width * heightmap.height
  ) {
    throw new TypeError("heightmap must contain valid width, height and Float32Array data");
  }
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

/**
 * Apply invert, scale and offset to every sample.
 * Values are clamped to [0, 1] by default to preserve the engine data contract.
 */
export function transformHeightmap(
  heightmap,
  { invert = false, scale = 1, offset = 0, clamp = true } = {},
) {
  assertHeightmap(heightmap);
  if (typeof invert !== "boolean") throw new TypeError("invert must be a boolean");
  if (!Number.isFinite(scale) || !Number.isFinite(offset)) {
    throw new RangeError("scale and offset must be finite numbers");
  }

  const data = new Float32Array(heightmap.data.length);
  for (let i = 0; i < data.length; i++) {
    const source = invert ? 1 - heightmap.data[i] : heightmap.data[i];
    const value = source * scale + offset;
    data[i] = clamp ? clamp01(value) : value;
  }

  return {
    width: heightmap.width,
    height: heightmap.height,
    data,
    metadata: {
      ...heightmap.metadata,
      transform: { invert, scale, offset, clamp },
    },
  };
}

/** Remap the current minimum/maximum sample to a configurable 0..1 output endpoints (reversed endpoints invert heights). */
export function normalizeHeightmap(heightmap, { outputMin = 0, outputMax = 1, freeEndpoints = false } = {}) {
  if (
    !Number.isFinite(outputMin) ||
    !Number.isFinite(outputMax) ||
    (!freeEndpoints && (outputMin < 0 || outputMin > 1 || outputMax < 0 || outputMax > 1))
  ) {
    throw new RangeError("Normalize output endpoints must each be within 0..1.");
  }
  assertHeightmap(heightmap);
  let min = Infinity;
  let max = -Infinity;
  for (const value of heightmap.data) {
    if (value < min) min = value;
    if (value > max) max = value;
  }

  const range = max - min;
  const data = new Float32Array(heightmap.data.length);
  if (range === 0) {
    data.fill(outputMin);
  } else {
    for (let i = 0; i < data.length; i++) {
      data[i] = outputMin + ((heightmap.data[i] - min) / range) * (outputMax - outputMin);
    }
  }

  return {
    width: heightmap.width,
    height: heightmap.height,
    data,
    metadata: {
      ...heightmap.metadata,
      normalized: true,
      sourceRange: { min, max },
      outputRange: { min: outputMin, max: outputMax },
    },
  };
}
