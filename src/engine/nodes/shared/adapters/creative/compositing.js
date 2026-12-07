import { clamp, createHeightmap, assertSameDimensions, unary, binary, sample } from "./heightfield.js";
import { slope } from "./filters.js";

export function domainWarp(a, b, p) {
  assertSameDimensions(a, b);
  const { strength = 0.15, angle = 90, inputStart = 0, inputEnd = 1 } = p,
    rad = (angle * Math.PI) / 180;
  if (!Number.isFinite(inputStart) || !Number.isFinite(inputEnd) || inputStart === inputEnd)
    throw new RangeError("Domain Warp input endpoints must differ");
  return createHeightmap(
    a.width,
    a.height,
    (x, y) => {
      const d = ((b.data[y * a.width + x] - inputStart) / (inputEnd - inputStart) - 0.5) * strength;
      return sample(a, x + Math.cos(rad) * d * a.width, y + Math.sin(rad) * d * a.height);
    },
    "domain-warp",
  );
}
export function heightBandMask(a, p) {
  const low = p.low ?? 0.35,
    high = p.high ?? 0.55,
    feather = p.feather ?? 0.05;
  if (!Number.isFinite(low) || !Number.isFinite(high) || !Number.isFinite(feather) || feather < 0)
    throw new RangeError("invalid height band range");
  const smooth = (t) => {
    const x = clamp(t);
    return x * x * (3 - 2 * x);
  };
  const inverted = low > high,
    start = Math.min(low, high),
    end = Math.max(low, high);
  return unary(
    a,
    (v) => {
      const band =
        feather === 0
          ? v >= start && v <= end
            ? 1
            : 0
          : smooth((v - (start - feather)) / feather) * smooth((end + feather - v) / feather);
      return inverted ? 1 - band : band;
    },
    "height-band-mask",
  );
}
export function heightSelect(a, b, p) {
  return binary(
    a,
    b,
    (v, w) => {
      const t = clamp((v - (p.threshold ?? 0.5)) / Math.max(0.0001, p.softness ?? 0.1) + 0.5);
      return v * (1 - t) + w * t;
    },
    "height-select",
  );
}
export function slopeBlend(a, b, p) {
  assertSameDimensions(a, b);
  const sl = slope(a, { strength: p.slopeStrength ?? 8 });
  return createHeightmap(
    a.width,
    a.height,
    (x, y) => {
      const i = y * a.width + x,
        t = clamp((sl.data[i] - (p.threshold ?? 0.3)) / Math.max(0.0001, p.softness ?? 0.2) + 0.5);
      return a.data[i] * (1 - t) + b.data[i] * t;
    },
    "slope-blend",
  );
}
