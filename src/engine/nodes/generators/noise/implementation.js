/**
 * HANNES Core Engine — deterministic noise primitives.
 * Pure JavaScript: no DOM, Three.js, canvas, or browser dependencies.
 */

export function hash(x, y, seed) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function fade(t) {
  return t * t * (3 - 2 * t);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Smooth interpolated value noise.
 * Returns values in the inclusive range [0, 1].
 */
export function valueNoise(x, y, seed = 1) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = fade(x - ix);
  const fy = fade(y - iy);

  const a = hash(ix, iy, seed);
  const b = hash(ix + 1, iy, seed);
  const c = hash(ix, iy + 1, seed);
  const d = hash(ix + 1, iy + 1, seed);

  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

/**
 * Fractal Brownian Motion built from value noise.
 * The implementation intentionally matches prototype 0.1.
 */
export function fbm(x, y, seed, octaves, roughness) {
  let sum = 0;
  let amplitude = 1;
  let normalization = 0;
  let frequency = 1;

  for (let octave = 0; octave < octaves; octave++) {
    sum += valueNoise(x * frequency, y * frequency, seed + octave * 1013) * amplitude;
    normalization += amplitude;
    amplitude *= roughness;
    if (amplitude === 0) break;
    frequency *= 2;
  }

  return sum / normalization;
}


/**
 * HANNES Core Engine — heightmap generation.
 * Output is a row-major Float32Array of normalized samples [0, 1].
 * Rendering scale/amplitude is deliberately kept outside this module.
 */



function assertInteger(name, value, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} must be an integer in [${min}, ${max}]`);
  }
}

export function generateHeightmap({
  resolution = 256,
  seed = 42,
  scale = 5,
  octaves = 5,
  roughness = 0.55,
} = {}) {
  assertInteger("resolution", resolution, 2, 4096);
  assertInteger("seed", seed, 0, 4294967295);
  if (!Number.isFinite(scale) || scale < 0.01 || scale > 1024) {
    throw new RangeError("scale must be a finite number in [0.01, 1024]");
  }
  assertInteger("octaves", octaves, 1, 32);

  if (!Number.isFinite(roughness) || roughness < 0 || roughness > 1) {
    throw new RangeError("roughness must be a number in the range [0, 1]");
  }

  const data = new Float32Array(resolution * resolution);

  for (let y = 0; y < resolution; y++) {
    for (let x = 0; x < resolution; x++) {
      const sample = fbm(
        (x / resolution) * scale,
        (y / resolution) * scale,
        seed,
        octaves,
        roughness,
      );
      data[y * resolution + x] = sample;
    }
  }

  return {
    width: resolution,
    height: resolution,
    data,
    metadata: { seed, scale, octaves, roughness },
  };
}
