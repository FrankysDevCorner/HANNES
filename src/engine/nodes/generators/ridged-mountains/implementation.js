/** Deterministic ridged multifractal terrain, independent of DOM and renderer. */
import { valueNoise } from "../noise/implementation.js";

export function generateRidgedHeightmap(
  {
    resolution = 256,
    seed = 42,
    scale = 4,
    octaves = 5,
    roughness = 0.55,
    sharpness = 2,
    warp = 0.35,
    blend = 1,
  } = {},
  base = null,
) {
  for (const [name, value, min, max] of [
    ["resolution", resolution, 2, 4096],
    ["seed", seed, 0, 2147483647],
    ["octaves", octaves, 1, 12],
  ]) {
    if (!Number.isInteger(value) || value < min || value > max)
      throw new RangeError(`${name} must be an integer from ${min} to ${max}`);
  }
  for (const [name, value, min, max] of [
    ["scale", scale, 0.1, 1024],
    ["roughness", roughness, 0.01, 1],
    ["sharpness", sharpness, 0.5, 8],
    ["warp", warp, 0, 2],
  ]) {
    if (!Number.isFinite(value) || value < min || value > max)
      throw new RangeError(`${name} must be in [${min}, ${max}]`);
  }
  if (!Number.isFinite(blend) || blend < 0 || blend > 1)
    throw new RangeError("blend must be in [0, 1]");
  if (
    base !== null &&
    (!Number.isInteger(base.width) ||
      !Number.isInteger(base.height) ||
      base.width !== base.height ||
      base.width < 2 ||
      !(base.data instanceof Float32Array) ||
      base.data.length !== base.width * base.height ||
      !base.data.every(Number.isFinite))
  )
    throw new TypeError("base terrain must be a finite square heightmap");
  if (base) resolution = base.width;
  const data = new Float32Array(resolution * resolution);
  for (let y = 0; y < resolution; y++)
    for (let x = 0; x < resolution; x++) {
      const u = (x / resolution) * scale,
        v = (y / resolution) * scale;
      const dx = (valueNoise(u * 0.7 + 19, v * 0.7 - 7, seed + 8191) - 0.5) * 2 * warp;
      const dy = (valueNoise(u * 0.7 - 11, v * 0.7 + 23, seed + 12289) - 0.5) * 2 * warp;
      let amplitude = 1,
        frequency = 1,
        total = 0,
        normalizer = 0,
        previous = 1;
      for (let octave = 0; octave < octaves; octave++) {
        const n = valueNoise((u + dx) * frequency, (v + dy) * frequency, seed + octave * 1013);
        const ridge = Math.pow(Math.max(0, 1 - Math.abs(n * 2 - 1)), sharpness);
        const signal = ridge * (0.55 + 0.45 * previous);
        total += signal * amplitude;
        normalizer += amplitude;
        previous = ridge;
        amplitude *= roughness;
        frequency *= 2;
      }
      data[y * resolution + x] = Math.max(0, Math.min(1, total / normalizer));
    }
  const ridges = {
    width: resolution,
    height: resolution,
    data,
    metadata: {
      operation: "ridged-mountains",
      kind: "ridge-mask",
      seed,
      scale,
      octaves,
      roughness,
      sharpness,
      warp,
    },
  };
  if (base) {
    const mixed = new Float32Array(data.length);
    for (let i = 0; i < mixed.length; i++)
      mixed[i] = Math.max(0, Math.min(1, base.data[i] * (1 - blend) + data[i] * blend));
    return {
      heightmap: {
        width: resolution,
        height: resolution,
        data: mixed,
        metadata: { ...base.metadata, operation: "ridged-mountains", blend },
      },
      ridges,
    };
  }
  return ridges;
}
