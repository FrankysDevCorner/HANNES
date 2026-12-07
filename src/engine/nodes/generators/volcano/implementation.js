/** Deterministic volcano field with crater rims; no DOM or rendering dependencies. */
import { valueNoise } from "../noise/implementation.js";

export function generateVolcanoHeightmap({
  resolution = 256,
  seed = 42,
  cones = 1,
  height = 0.85,
  radius = 0.32,
  steepness = 1.8,
  craterRadius = 0.22,
  craterDepth = 0.5,
  distortion = 0.18,
} = {}) {
  for (const [name, v, min, max] of [
    ["resolution", resolution, 2, 4096],
    ["seed", seed, 0, 2147483647],
    ["cones", cones, 1, 12],
  ]) {
    if (!Number.isInteger(v) || v < min || v > max)
      throw new RangeError(`${name} must be an integer in [${min}, ${max}]`);
  }
  for (const [name, v, min, max] of [
    ["height", height, 0, 1],
    ["radius", radius, 0.04, 1],
    ["steepness", steepness, 0.3, 8],
    ["craterRadius", craterRadius, 0, 0.8],
    ["craterDepth", craterDepth, 0, 1],
    ["distortion", distortion, 0, 1],
  ]) {
    if (!Number.isFinite(v) || v < min || v > max)
      throw new RangeError(`${name} must be in [${min}, ${max}]`);
  }
  const centers = [];
  for (let i = 0; i < cones; i++) {
    // First cone stays central; subsequent cones form reproducible satellite volcanoes.
    const cx = i === 0 ? 0.5 : 0.12 + 0.76 * valueNoise(i * 7.13 + 11, seed * 0.013 + 3, seed + 67);
    const cy = i === 0 ? 0.5 : 0.12 + 0.76 * valueNoise(i * 9.31 + 23, seed * 0.017 + 7, seed + 89);
    centers.push([
      cx,
      cy,
      i === 0 ? 1 : 0.45 + 0.45 * valueNoise(i * 5.17, seed * 0.023, seed + 101),
    ]);
  }
  const data = new Float32Array(resolution * resolution);
  for (let y = 0; y < resolution; y++)
    for (let x = 0; x < resolution; x++) {
      const u = x / (resolution - 1),
        v = y / (resolution - 1);
      let elevation = 0;
      for (let i = 0; i < centers.length; i++) {
        const [cx, cy, weight] = centers[i];
        const dx = u - cx,
          dy = v - cy;
        const theta = Math.atan2(dy, dx);
        const large = valueNoise(u * 5.5 + i * 13, v * 5.5 - i * 17, seed + 119);
        const fine = valueNoise(u * 17 + i * 7, v * 17 - i * 11, seed + 223);
        const radialWarp =
          1 +
          distortion *
            (0.5 * Math.sin(theta * 5 + i * 2.3) +
              0.3 * Math.sin(theta * 9 - i) +
              0.5 * (large - 0.5) +
              0.2 * (fine - 0.5));
        const r = (Math.hypot(dx, dy) * radialWarp) / (radius * (i === 0 ? 1 : 0.68));
        if (r >= 1) continue;
        // A tapered volcanic cone with a depression inside the summit rim.
        const cone = Math.pow(1 - r, steepness);
        const rimRadius = craterRadius;
        const crater = rimRadius > 0 ? Math.max(0, 1 - r / rimRadius) : 0;
        const craterCut = craterDepth * crater * crater;
        const shape = Math.max(0, cone - craterCut);
        elevation = Math.max(elevation, Math.min(1, height * weight * shape));
      }
      data[y * resolution + x] = elevation;
    }
  return {
    width: resolution,
    height: resolution,
    data,
    metadata: {
      operation: "volcano",
      seed,
      cones,
      height,
      radius,
      steepness,
      craterRadius,
      craterDepth,
      distortion,
    },
  };
}
