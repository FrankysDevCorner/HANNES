import { clamp, hash } from "./heightfield.js";

export function reactionDiffusion(p) {
  const n = p.resolution ?? 256,
    steps = p.iterations ?? 120,
    feed = p.feed ?? 0.0367,
    kill = p.kill ?? 0.0649,
    seed = p.seed ?? 42;
  if (
    !Number.isInteger(n) ||
    n < 2 ||
    n > 4096 ||
    !Number.isInteger(steps) ||
    steps < 1 ||
    steps > 500 ||
    ![feed, kill].every(Number.isFinite) ||
    feed < 0 ||
    feed > 0.1 ||
    kill < 0 ||
    kill > 0.1
  )
    throw new RangeError("Invalid reaction-diffusion parameters");
  const size = n * n;
  let u = new Float32Array(size).fill(1),
    v = new Float32Array(size),
    nextU = new Float32Array(size),
    nextV = new Float32Array(size);
  const cx = Math.floor(n / 2),
    cy = Math.floor(n / 2),
    r = Math.max(1, Math.floor(n / 16));
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      if ((Math.abs(x - cx) < r && Math.abs(y - cy) < r) || hash(x >> 3, y >> 3, seed) > 0.985) {
        v[i] = 0.8;
        u[i] = 0.5;
      }
    }
  for (let t = 0; t < steps; t++) {
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = y * n + x,
          l = y * n + ((x + n - 1) % n),
          rr = y * n + ((x + 1) % n),
          up = ((y + n - 1) % n) * n + x,
          dn = ((y + 1) % n) * n + x;
        const a = u[i],
          b = v[i],
          reaction = a * b * b;
        const lapU = u[l] + u[rr] + u[up] + u[dn] - 4 * a,
          lapV = v[l] + v[rr] + v[up] + v[dn] - 4 * b;
        nextU[i] = clamp(a + 0.16 * lapU - reaction + feed * (1 - a));
        nextV[i] = clamp(b + 0.08 * lapV + reaction - (feed + kill) * b);
      }
    [u, nextU] = [nextU, u];
    [v, nextV] = [nextV, v];
  }
  return {
    width: n,
    height: n,
    data: v,
    metadata: { operation: "reaction-diffusion", iterations: steps, feed, kill, seed },
  };
}
/** Multiscale local cavity / exposure approximation (not ray-traced AO). */
